// Step 3: the first release year of every MusicBrainz recording. Streams the dump's tables once.
//   gcc -O2 -o years 03_years.c && ./years <dump folder> <out>
// Writes, one entry per recording id:
//   <out>      uint16  first year, compilations, bootleg-like collections and DJ mixes left out
//   <out>.c    uint8   how many releases carry that year
//   <out>.any  uint16  first year on any release
//   <out>.n    uint8   how many releases it is on
//   <out>.2    uint16  a likelier year, where one lone release is dated two to four years before three or more that agree. The lone
//                      one may be a slip of the pen ("Paint It Black": one release dated 1964, dozens from 1966) or the first single;
//                      20_integrate.py takes the likelier year only when the song's first chart entry agrees with it.
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define RECORDINGS 60000000u
#define MEDIA 80000000u
#define RELEASES 8000000u
#define GROUPS 8000000u

static char *line = NULL;
static size_t cap = 0;

static FILE *table(const char *dir, const char *name) {
    char p[512];
    snprintf(p, sizeof p, "%s/%s", dir, name);
    FILE *f = fopen(p, "rb");
    if (!f) {
        perror(p);
        exit(1);
    }
    setvbuf(f, NULL, _IOFBF, 1 << 20);
    return f;
}
static void save(const char *out, const char *end, const void *a, size_t size) {
    char p[512];
    snprintf(p, sizeof p, "%s%s", out, end);
    FILE *g = fopen(p, "wb");
    fwrite(a, size, RECORDINGS, g);
    fclose(g);
}
static int year(const char *p) {
    int y = *p == '\\' ? 0 : atoi(p);
    return y >= 1890 && y <= 2026 ? y : 0;
}

int main(int argc, char **v) {
    if (argc < 3) return 1;
    uint16_t *rel_year = calloc(RELEASES, 2), *any = calloc(RECORDINGS, 2);
    uint16_t *y1 = calloc(RECORDINGS, 2), *y2 = calloc(RECORDINGS, 2);
    uint8_t *c1 = calloc(RECORDINGS, 1), *c2 = calloc(RECORDINGS, 1), *n = calloc(RECORDINGS, 1);
    uint8_t *group_skip = calloc(GROUPS, 1), *rel_skip = calloc(RELEASES, 1);
    uint32_t *medium_of = calloc(MEDIA, 4);

    FILE *f = table(v[1], "release_country");
    while (getline(&line, &cap, f) > 0) {
        char *p = line;
        unsigned r = strtoul(p, &p, 10);
        p = strchr(p + 1, '\t');
        int y = p ? year(p + 1) : 0;
        if (y && r < RELEASES && (!rel_year[r] || y < rel_year[r])) rel_year[r] = y;
    }
    fclose(f);
    f = table(v[1], "release_unknown_country");
    while (getline(&line, &cap, f) > 0) {
        char *p = line;
        unsigned r = strtoul(p, &p, 10);
        int y = *p == '\t' ? year(p + 1) : 0;
        if (y && r < RELEASES && (!rel_year[r] || y < rel_year[r])) rel_year[r] = y;
    }
    fclose(f);

    f = table(v[1], "release_group_secondary_type_join"); // 1 compilation, 6 live, 8 DJ mix
    while (getline(&line, &cap, f) > 0) {
        char *p = line;
        unsigned g = strtoul(p, &p, 10);
        int t = atoi(p + 1);
        if (g < GROUPS && (t == 1 || t == 6 || t == 8)) group_skip[g] = 1;
    }
    fclose(f);
    f = table(v[1], "release");
    while (getline(&line, &cap, f) > 0) {
        char *p = line;
        unsigned r = strtoul(p, &p, 10);
        for (int k = 0; *p && k < 4; p++) k += *p == '\t';
        unsigned g = strtoul(p, &p, 10);
        if (r < RELEASES && g < GROUPS) rel_skip[r] = group_skip[g];
    }
    fclose(f);
    f = table(v[1], "medium");
    while (getline(&line, &cap, f) > 0) {
        char *p = line;
        unsigned m = strtoul(p, &p, 10), r = strtoul(p + 1, &p, 10);
        if (m < MEDIA && r < RELEASES) medium_of[m] = r;
    }
    fclose(f);

    f = table(v[1], "track");
    while (getline(&line, &cap, f) > 0) {
        char *p = strchr(line, '\t');
        p = p ? strchr(p + 1, '\t') : NULL;
        if (!p) continue;
        unsigned i = strtoul(p + 1, &p, 10), m = strtoul(p + 1, &p, 10);
        if (i >= RECORDINGS || m >= MEDIA || !medium_of[m]) continue;
        uint32_t r = medium_of[m];
        uint16_t y = rel_year[r];
        if (n[i] < 255) n[i]++;
        if (!y) continue;
        if (!any[i] || y < any[i]) any[i] = y;
        if (rel_skip[r]) continue;
        if (!y1[i] || y < y1[i]) { // a new first year; the old one comes second
            y2[i] = y1[i];
            c2[i] = c1[i];
            y1[i] = y;
            c1[i] = 1;
        } else if (y == y1[i]) {
            if (c1[i] < 255) c1[i]++;
        } else if (!y2[i] || y < y2[i]) {
            y2[i] = y;
            c2[i] = 1;
        } else if (y == y2[i] && c2[i] < 255)
            c2[i]++;
    }
    fclose(f);
    for (unsigned i = 0; i < RECORDINGS; i++)
        if (c1[i] != 1 || y2[i] < y1[i] + 2 || y2[i] > y1[i] + 4 || c2[i] < 3) y2[i] = 0;
    save(v[2], "", y1, 2);
    save(v[2], ".c", c1, 1);
    save(v[2], ".2", y2, 2);
    save(v[2], ".any", any, 2);
    save(v[2], ".n", n, 1);
    return 0;
}
