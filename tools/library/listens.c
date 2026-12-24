/* Reads ListenBrainz' file of listens (CC0, JSON lines, about 1,500 GB unpacked) from standard input and keeps two things that many of them
   say: which video at YouTube was played for an artist and title, and under which number at Spotify a song of ours was played. Nothing about
   who listened, or when, is read or kept. For step 38.

       cc -O3 -mavx2 -D_GNU_SOURCE -o listens listens.c
       zstd -dc --long=31 listens.tar.zst | ./listens lb_fold.bin lb_want.bin lb_spotify.tsv > lb_videos.tsv

   lb_fold.bin and lb_want.bin come from `38_listens.py want`: what each letter is compared as, and our songs as hashes of artist and title.
   To lb_videos.tsv, once for each video and name:  number  video  seconds  m or y  artist  title  record
       as they stand in the file, with JSON's escapes; m when it was played in YouTube Music, y when at YouTube
       and at the end, for what was played more than once:  =number  how often
   To lb_spotify.tsv:  song  number at Spotify  how often */
#include <immintrin.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef uint64_t u64;
#define SEED 1469598103934665603ull
#define PRIME 0x100000001b3ull

/* the next `word` in [p, e): its first and last letter are looked for in 32 places at once */
static char *next(char *p, char *e, const char *word, int n) {
    const __m256i a = _mm256_set1_epi8(word[0]), z = _mm256_set1_epi8(word[n - 1]);
    for (; p + 32 + n <= e; p += 32) {
        uint32_t m = _mm256_movemask_epi8(_mm256_and_si256(_mm256_cmpeq_epi8(_mm256_loadu_si256((void *)p), a),
                                                           _mm256_cmpeq_epi8(_mm256_loadu_si256((void *)(p + n - 1)), z)));
        for (; m; m &= m - 1) {
            char *q = p + __builtin_ctz(m);
            if (!memcmp(q, word, n)) return q;
        }
    }
    for (; p + n <= e; p++)
        if (!memcmp(p, word, n)) return p;
    return 0;
}
#define NEXT(p, e, word) next(p, e, word, sizeof(word) - 1)

/* the text of a field in the line, as it stands, or nothing */
static int text_(char *p, char *e, const char *name, int n, char **from) {
    char *s = next(p, e, name, n), *t;
    *from = p;
    if (!s) return 0;
    s += n;
    for (t = s; t < e && *t != '"'; t++)
        if (*t == '\\') t++;
    *from = s;
    return t < e ? t - s : 0;
}
#define TEXT(p, e, name, from) text_(p, e, "\"" name "\":\"", sizeof(name) + 3, from)

/* ---- videos ---- */
#define SLOTS (1u << 26)
static u64 *seen;
static uint32_t *times;
static long plays, kinds;

static int fine(char c) { return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_' || c == '-'; }
static u64 mix(u64 h, const char *s, int n) {
    for (int i = 0; i < n; i++) h = (h ^ (unsigned char)s[i]) * PRIME;
    return h ^ (h >> 29);
}
static void video(char *p, char *e) {
    char *v = NEXT(p, e, "watch?v="), *a, *t, *r, *d;
    if (v) v += 8;
    else if ((v = NEXT(p, e, "youtu.be/"))) v += 9;
    else if ((v = NEXT(p, e, "\"youtube_id\":\""))) v += 14;
    else return;
    for (int i = 0; i < 11; i++)
        if (v + i >= e || !fine(v[i])) return;
    int na = TEXT(p, e, "artist_name", &a), nt = TEXT(p, e, "track_name", &t), nr = TEXT(p, e, "release_name", &r);
    if (!na || !nt || na > 200 || nt > 200) return;
    plays++;
    u64 h = mix(mix(mix(SEED, v, 11), a, na), t, nt);
    if (!h) h = 1;
    uint32_t i = h & (SLOTS - 1);
    while (seen[i] && seen[i] != h) i = (i + 1) & (SLOTS - 1);
    if (seen[i]) {
        times[i]++;
        return;
    }
    if (kinds > SLOTS / 10 * 8) return;
    seen[i] = h;
    times[i] = 1;
    kinds++;
    double s = 0;
    if ((d = NEXT(p, e, "\"duration_ms\":"))) s = atof(d + 14 + (d[14] == '"')) / 1000;
    else if ((d = NEXT(p, e, "\"duration\":"))) s = atof(d + 11 + (d[11] == '"'));
    printf("%llx\t%.11s\t%d\t%c\t%.*s\t%.*s\t%.*s\n", (unsigned long long)h, v, s > 0 && s < 36000 ? (int)(s + .5) : 0,
           NEXT(p, e, "music.youtube") || NEXT(p, e, "YouTube Music") ? 'm' : 'y', na, a, nt, t, nr > 200 ? 200 : nr, r);
}

/* ---- Spotify ---- */
static uint16_t fold[65536][3];
#define WSLOTS (1u << 23)
static struct { u64 key; uint32_t song; } *want;
static unsigned char *known; /* the artists of ours, a bit each */
#define KNOWN (1ull << 30)
static struct { char id[22]; uint32_t n; } (*cand)[4];
static uint32_t songs;
#define CSLOTS (1u << 25)
static struct { u64 tag; int32_t song; uint32_t n; } *cache; /* what a number was found to be, so that it is read once */
static char (*ids)[22];
static long tracks, ofours;

static int hex(char c) { return c <= '9' ? c - '0' : (c | 32) - 'a' + 10; }
/* the letters and digits of a text, folded, as one number; 0 when it has none */
static u64 letters(const char *s, const char *e) {
    u64 h = SEED;
    int any = 0;
    while (s < e) {
        unsigned c = (unsigned char)*s++;
        if (c == '\\' && s < e) {
            c = *s++;
            if (c == 'u' && s + 4 <= e) {
                c = hex(s[0]) << 12 | hex(s[1]) << 8 | hex(s[2]) << 4 | hex(s[3]);
                s += 4;
            } else if (c != '"' && c != '\\' && c != '/')
                c = ' ';
        } else if (c >= 0xf0) {
            s += 3;
            continue;
        } else if (c >= 0xe0 && s + 2 <= e) {
            c = (c & 15) << 12 | (s[0] & 63) << 6 | (s[1] & 63);
            s += 2;
        } else if (c >= 0xc0 && s < e)
            c = (c & 31) << 6 | (*s++ & 63);
        for (int k = 0; k < 3 && fold[c & 0xffff][k]; k++) {
            h = (h ^ fold[c & 0xffff][k]) * PRIME;
            any = 1;
        }
    }
    return any ? h : 0;
}
static u64 pair(u64 a, u64 t) {
    u64 h = (a * 0x9E3779B97F4A7C15ull ^ t) * 0xff51afd7ed558ccdull;
    h ^= h >> 32;
    return h ? h : 1;
}
static int look(u64 a, u64 t) {
    if (!t) return -1;
    u64 k = pair(a, t);
    for (uint32_t i = k & (WSLOTS - 1); want[i].key; i = (i + 1) & (WSLOTS - 1))
        if (want[i].key == k) return want[i].song;
    return -1;
}
static int ours(u64 a) { return a && (known[(a & (KNOWN - 1)) >> 3] >> (a & 7) & 1); }

/* what is left of a title after a dash or a bracket tells pressings apart, not takes: "2011 Remaster", "feat. Nate Dogg" */
static int harmless(const char *p, const char *e) {
    static const char *good[] = {"remaster", "mono", "stereo", "feat", "ft.", "with ", "from ", "single version", "album version", "radio edit",
                                 "radio version", "single edit", "original mix", "original version", "bonus track", "soundtrack", "theme", 0},
                      *bad[] = {"live", "remix", "acoustic", "demo", "instrumental", "karaoke", "session", "unplugged", "re-record", "rerecord",
                                "rework", "extended", "dub", "a cappella", "acapella", "sped up", "slowed", "orchestra", "piano", "medley", 0};
    char b[161];
    int n = e - p > 160 ? 160 : e - p, ok = 0;
    for (int i = 0; i < n; i++) b[i] = p[i] >= 'A' && p[i] <= 'Z' ? p[i] | 32 : p[i];
    b[n] = 0;
    for (int i = 0; good[i] && !ok; i++) ok = !!strstr(b, good[i]);
    for (int i = 0; bad[i] && ok; i++) ok = !strstr(b, bad[i]);
    return ok;
}
static int song(char *p, char *e) {
    char *a, *t;
    int na = TEXT(p, e, "artist_name", &a), nt = TEXT(p, e, "track_name", &t), r;
    if (!na || !nt) return -1;
    char *ae = a + na, *te = t + nt;
    u64 A = letters(a, ae);
    if (!ours(A)) { /* the first of several */
        static const char *cut[] = {", ", " & ", " feat", " ft", ";", " x ", " and ", " with ", " / ", 0};
        char *c = ae, *q;
        for (int i = 0; cut[i]; i++)
            if ((q = memmem(a, c - a, cut[i], strlen(cut[i])))) c = q;
        if (c == ae || !ours(A = letters(a, c))) return -1;
    }
    if ((r = look(A, letters(t, te))) >= 0) return r;
    static const char *at[] = {" - ", " (", " [", 0};
    for (int i = 0; at[i]; i++) {
        char *c = memmem(t, nt, at[i], strlen(at[i]));
        if (c && harmless(c, te) && (r = look(A, letters(t, c))) >= 0) return r;
    }
    return -1;
}
static void count(int s, const char *id, uint32_t n) {
    int low = 0;
    for (int k = 0; k < 4; k++) {
        if (cand[s][k].n && !memcmp(cand[s][k].id, id, 22)) {
            cand[s][k].n += n;
            return;
        }
        if (cand[s][k].n < cand[s][low].n) low = k;
    }
    if (cand[s][low].n < n) {
        memcpy(cand[s][low].id, id, 22);
        cand[s][low].n = n;
    }
}
static void spotify(char *q, char *line, char *end) {
    char *id = q + 18;
    if (id + 22 > end) return;
    u64 h = 0, g = 0;
    memcpy(&h, id, 8);
    memcpy(&g, id + 8, 8);
    h = (h * 0x9E3779B97F4A7C15ull) ^ (g * 0xff51afd7ed558ccdull);
    memcpy(&g, id + 14, 8);
    h = (h ^ g) * PRIME;
    h ^= h >> 31;
    if (!h) h = 1;
    uint32_t i = h & (CSLOTS - 1);
    tracks++;
    if (cache[i].tag != h) {
        if (cache[i].tag && cache[i].song >= 0) count(cache[i].song, ids[i], cache[i].n);
        for (int k = 0; k < 22; k++)
            if (!fine(id[k])) return;
        cache[i].tag = h;
        cache[i].n = 0;
        memcpy(ids[i], id, 22);
        if (!line) line = q;
        cache[i].song = song(line, end);
    }
    cache[i].n++;
    ofours += cache[i].song >= 0;
}

static void *whole(const char *f, size_t *n) {
    FILE *g = fopen(f, "rb");
    if (!g) exit(2);
    fseek(g, 0, SEEK_END);
    *n = ftell(g);
    rewind(g);
    char *b = malloc(*n + 1);
    if (fread(b, 1, *n, g) != *n) exit(2);
    fclose(g);
    return b;
}
int main(int c, char **v) {
    size_t n, cap = 1 << 26, have = 0;
    if (c < 4) return 2;
    char *f = whole(v[1], &n);
    memcpy(fold, f, sizeof fold);
    u64 *w = whole(v[2], &n); /* how many artists, entries, songs; the artists; then key and song of each entry */
    known = calloc(KNOWN / 8, 1);
    want = calloc(WSLOTS, sizeof *want);
    songs = w[2];
    for (u64 i = 0; i < w[0]; i++) known[(w[3 + i] & (KNOWN - 1)) >> 3] |= 1 << (w[3 + i] & 7);
    for (u64 i = 0, *x = w + 3 + w[0]; i < w[1]; i++, x += 2) {
        uint32_t k = x[0] & (WSLOTS - 1);
        while (want[k].key && want[k].key != x[0]) k = (k + 1) & (WSLOTS - 1);
        if (!want[k].key) want[k].key = x[0], want[k].song = x[1];
    }
    cand = calloc(songs, sizeof *cand);
    cache = calloc(CSLOTS, sizeof *cache);
    ids = calloc(CSLOTS, sizeof *ids);
    seen = calloc(SLOTS, 8);
    times = calloc(SLOTS, 4);
    char *buf = malloc(cap + 64);
    setvbuf(stdout, 0, _IOFBF, 1 << 20);
    long all = 0, told = 0, got;
    while ((got = fread(buf + have, 1, cap - have, stdin)) > 0) {
        have += got;
        all += got;
        char *end = memrchr(buf, '\n', have), *p, *q;
        if (!end) {
            have = 0; /* a line longer than the buffer is not one of ours */
            continue;
        }
        for (p = buf; (q = NEXT(p, end, "youtu"));) {
            char *a = memrchr(p, '\n', q - p), *b = memchr(q, '\n', end + 1 - q);
            video(a ? a + 1 : p, b);
            p = b;
        }
        for (p = buf; (q = NEXT(p, end, "spotify.com/track/"));) {
            char *a = memrchr(p, '\n', q - p), *b = memchr(q, '\n', end + 1 - q);
            spotify(q, a ? a + 1 : p, b);
            p = b;
        }
        have = buf + have - end - 1;
        memmove(buf, end + 1, have);
        if (all / 20000000000 > told) {
            told = all / 20000000000;
            fprintf(stderr, "%ld GB, %ld videos played, %ld kinds; %ld at Spotify, %ld of ours\n", all / 1000000000, plays, kinds, tracks, ofours);
        }
    }
    for (uint32_t i = 0; i < SLOTS; i++)
        if (times[i] > 1) printf("=%llx\t%u\n", (unsigned long long)seen[i], times[i]);
    for (uint32_t i = 0; i < CSLOTS; i++)
        if (cache[i].tag && cache[i].song >= 0) count(cache[i].song, ids[i], cache[i].n);
    FILE *g = fopen(v[3], "w");
    for (uint32_t s = 0; s < songs; s++)
        for (int k = 0; k < 4; k++)
            if (cand[s][k].n) fprintf(g, "%u\t%.22s\t%u\n", s, cand[s][k].id, cand[s][k].n);
    fclose(g);
    fprintf(stderr, "%ld GB, %ld videos played, %ld kinds; %ld at Spotify, %ld of ours\n", all / 1000000000, plays, kinds, tracks, ofours);
    return 0;
}
