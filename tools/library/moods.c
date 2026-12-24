/* Reads what AcousticBrainz (CC0) measured in recordings, for step 44, and keeps the recordings that are ours.
   cc -O3 -o moods moods.c
   … | zstd -dc | ./moods want.bin        its archives of moods: number, seconds, gain, and in hundredths how danceable, acoustic, aggressive,
                                          electronic, happy, made for a party, relaxed, sad and sung each one was heard to be
   … | zstd -dc | ./moods want.bin csv    its tables of tempo and loudness: the lines of our recordings as they are
   want.bin holds the numbers of our recordings, 16 bytes each, in order. */
#define _GNU_SOURCE
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static unsigned char *W;
static size_t N;

static int hex(int c) { return c >= '0' && c <= '9' ? c - '0' : c >= 'a' && c <= 'f' ? c - 'a' + 10 : -1; }
/* the 16 bytes of a number written with its dashes */
static int number(const char *s, unsigned char *b) {
  int n = 0;
  for (int i = 0; i < 36; i++) {
    if (s[i] == '-') continue;
    int a = hex(s[i]), c = i < 35 ? hex(s[i + 1]) : -1;
    if (a < 0 || c < 0 || n > 15) return 0;
    b[n++] = a << 4 | c;
    i++;
  }
  return n == 16;
}
static int ours(const unsigned char *b) {
  size_t a = 0, z = N;
  while (a < z) {
    size_t m = (a + z) / 2;
    int d = memcmp(W + 16 * m, b, 16);
    if (!d) return 1;
    if (d < 0) a = m + 1; else z = m;
  }
  return 0;
}
/* the number after `of` within what follows `in`; `at` moves on, as the parts come in the order of the alphabet */
static double part(const char *d, size_t n, size_t *at, const char *in, const char *of) {
  const char *p = memmem(d + *at, n - *at, in, strlen(in));
  if (!p) return -1;
  size_t a = p - d + strlen(in), z = a + 200 < n ? a + 200 : n;
  *at = a;
  const char *q = memmem(d + a, z - a, of, strlen(of));
  return q ? strtod(q + strlen(of), 0) : -1;
}
static const char *PART[][2] = {
  {"\"danceability\":{\"all\":{", "\"danceable\":"},       {"\"mood_acoustic\":{\"all\":{", "\"acoustic\":"},
  {"\"mood_aggressive\":{\"all\":{", "\"aggressive\":"},   {"\"mood_electronic\":{\"all\":{", "\"electronic\":"},
  {"\"mood_happy\":{\"all\":{", "\"happy\":"},             {"\"mood_party\":{\"all\":{", "\"party\":"},
  {"\"mood_relaxed\":{\"all\":{", "\"relaxed\":"},         {"\"mood_sad\":{\"all\":{", "\"sad\":"},
  {"\"voice_instrumental\":{\"all\":{", "\"voice\":"},
};
static double plain(const char *d, size_t n, const char *k) {
  const char *p = memmem(d, n, k, strlen(k));
  return p ? strtod(p + strlen(k), 0) : 0;
}

int main(int c, char **v) {
  FILE *f = fopen(v[1], "rb");
  if (!f) return 1;
  fseek(f, 0, SEEK_END);
  N = ftell(f) / 16;
  rewind(f);
  W = malloc(16 * N);
  if (fread(W, 16, N, f) != N) return 1;
  setvbuf(stdin, malloc(1 << 22), _IOFBF, 1 << 22);
  unsigned char b[16];
  size_t seen = 0, kept = 0;
  if (c > 2) {
    char *l = 0;
    size_t m = 0;
    ssize_t n;
    while ((n = getline(&l, &m, stdin)) > 0) {
      char *p = l;
      if (n > 600) p = memmem(l, n, "mbid,", 5) ? memmem(l, n, "mbid,", 5) : l; /* the head of the archive stands before the first line */
      seen++;
      if (!strncmp(p, "mbid", 4)) { fprintf(stderr, "%s", p); continue; }
      if (n > 37 && number(p, b) && ours(b)) { fputs(p, stdout); kept++; }
    }
  } else {
    char h[512], *d = 0;
    size_t room = 0;
    while (fread(h, 1, 512, stdin) == 512) {
      if (!h[0]) continue;
      size_t n = strtoul(h + 124, 0, 8), all = (n + 511) / 512 * 512;
      if (all + 1 > room) d = realloc(d, room = all + 65536);
      if (fread(d, 1, all, stdin) != all) break;
      if (h[156] != '0' && h[156]) continue;
      const char *s = strrchr(h, '/');
      if (!s || strlen(s) < 40 || !number(s + 1, b)) continue;
      seen++;
      if (!ours(b)) continue;
      kept++;
      printf("%.36s\t%.0f\t%.1f\t", s + 1, plain(d, n, "\"length\":"), plain(d, n, "\"replay_gain\":"));
      size_t at = 0;
      for (int i = 0; i < 9; i++) {
        double x = part(d, n, &at, PART[i][0], PART[i][1]);
        printf("%s%.0f", i ? " " : "", x < 0 ? -1 : x * 100);
      }
      putchar('\n');
    }
  }
  fprintf(stderr, "%zu read, %zu ours\n", seen, kept);
  return 0;
}
