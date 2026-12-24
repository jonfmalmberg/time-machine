/* Reads Discogs' monthly file of releases (XML, about 80 GB unpacked) from standard input and writes out only the releases that carry
   videos and name one of the artists asked for, in short lines. For step 37.

       cc -O3 -o discogs_releases discogs_releases.c
       gzip -dc releases.xml.gz | ./discogs_releases artists.txt > short.txt

   artists.txt has one Discogs artist number a line. The lines written:
       R  release           title            A  artist number   name
       T  track title       length           artist numbers with commas, when the track has its own
       V  video             seconds          title              the second line of the text, when the video came from the record's own label
   A second file of artist numbers names those whose songs need a year. For every record of theirs, with videos or without:
       Y  year              artist number    track title        c when the record is a compilation: its date is not that of the song */
#define _GNU_SOURCE
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MOST 40000000
static unsigned char *want, *late;
static char *buf;
static long releases, kept, videos;

static int in(unsigned char *set, long i) { return set && i > 0 && i < MOST && (set[i >> 3] >> (i & 7) & 1); }
static int wanted(long i) { return in(want, i); }

/* what stands between a and b in [p, e), or 0 */
static char *between(char *p, char *e, const char *a, const char *b, char **end) {
    char *s = memmem(p, e - p, a, strlen(a));
    if (!s) return 0;
    s += strlen(a);
    char *t = memmem(s, e - s, b, strlen(b));
    if (!t) return 0;
    *end = t;
    return s;
}

static void put(char *s, char *e) {
    for (; s < e; s++) putchar_unlocked(*s == '\n' || *s == '\t' || *s == '\r' ? ' ' : *s);
}

/* the artists of a block: calls for each number; writes A lines or a list with commas */
static int artists(char *p, char *e, int list) {
    int any = 0, n = 0;
    char *x, *y;
    while ((x = between(p, e, "<artist><id>", "</id>", &y))) {
        long i = atol(x);
        any |= wanted(i);
        if (list == 1) printf(n ? ",%ld" : "%ld", i);
        if (list == 2) {
            char *t, *s = between(y, e, "<name>", "</name>", &t);
            printf("A\t%ld\t", i);
            if (s) put(s, t);
            putchar_unlocked('\n');
        }
        n++;
        p = y;
    }
    return any;
}

/* when the songs of a record came out, for those of its artists who are asked for */
static void years(char *p, char *e) {
    char *ae = e, *a = between(p, e, "<artists>", "</artists>", &ae), *ye, *y = between(p, e, "<released>", "</released>", &ye);
    char *te, *t = between(p, e, "<tracklist>", "</tracklist>", &te);
    int year = y ? atoi(y) : 0;
    if (!a || !t || a > t || year < 1890) return;
    int late_date = !!memmem(ae, t - ae, ">Compilation<", 13);
    long L[16];
    int n = 0;
    for (char *q = a, *x, *z; n < 16 && (x = between(q, ae, "<artist><id>", "</id>", &z)); q = z)
        if (in(late, atol(x))) L[n++] = atol(x);
    for (char *q = t; (q = memmem(q, te - q, "<track>", 7));) {
        q += 7;
        char *next = memmem(q, te - q, "<track>", 7), *z = next ? next : te, *te2, *title = between(q, z, "<title>", "</title>", &te2);
        if (!title) continue;
        char *xe, *x = between(q, z, "<artists>", "</artists>", &xe);
        long own[16], *who = L;
        int m = n;
        if (x) {
            who = own;
            m = 0;
            for (char *c = x, *d, *f; m < 16 && (d = between(c, xe, "<artist><id>", "</id>", &f)); c = f)
                if (in(late, atol(d))) own[m++] = atol(d);
        }
        for (int k = 0; k < m; k++) {
            printf("Y\t%d\t%ld\t", year, who[k]);
            put(title, te2);
            printf(late_date ? "\tc\n" : "\t\n");
        }
    }
}

static void one(char *p, char *e) {
    char *ve, *v = between(p, e, "<videos>", "</videos>", &ve);
    releases++;
    if (late) years(p, e);
    if (!v) return;
    char *ae = e, *a = between(p, e, "<artists>", "</artists>", &ae);
    char *te, *t = between(p, e, "<tracklist>", "</tracklist>", &te);
    if (!a || !t || a > t) return;
    int any = artists(a, ae, 0);
    for (char *q = t, *x, *y; !any && (x = between(q, te, "<artists>", "</artists>", &y)); q = y) any = artists(x, y, 0);
    if (!any) return;
    kept++;
    char *ne, *n = between(ae, t, "<title>", "</title>", &ne);
    printf("R\t%ld\t", atol(p));
    if (n) put(n, ne);
    putchar_unlocked('\n');
    artists(a, ae, 2);
    for (char *q = t; (q = memmem(q, te - q, "<track>", 7));) {
        q += 7;
        char *next = memmem(q, te - q, "<track>", 7), *z = next ? next : te, *y, *x = between(q, z, "<title>", "</title>", &y);
        if (!x) continue;
        printf("T\t");
        put(x, y);
        putchar_unlocked('\t');
        if ((x = between(q, z, "<duration>", "</duration>", &y))) put(x, y);
        putchar_unlocked('\t');
        if ((x = between(q, z, "<artists>", "</artists>", &y))) artists(x, y, 1);
        putchar_unlocked('\n');
    }
    for (char *q = v; (q = memmem(q, ve - q, "watch?v=", 8));) {
        q += 8;
        char *z = memmem(q, ve - q, "</video>", 8);
        if (!z) z = ve;
        char *s = memmem(q, z - q, "duration=\"", 10);
        if (s && memmem(q, z - q, "embed=\"true\"", 12)) {
            char *y, *x = between(q, z, "<title>", "</title>", &y);
            videos++;
            printf("V\t%.11s\t%ld\t", q, atol(s + 10));
            if (x) put(x, y);
            putchar_unlocked('\t');
            if ((x = memmem(q, z - q, "<description>Provided to YouTube by", 35))) {
                while (x < z && *x != '\n') x++;
                while (x < z && (*x == '\n' || !strncmp(x, "&#13;", 5))) x += *x == '\n' ? 1 : 5;
                for (y = x; y < z && *y != '\n' && strncmp(y, "&#13;", 5) && *y != '<'; y++);
                put(x, y);
            }
            putchar_unlocked('\n');
        }
        q = z;
    }
}

static unsigned char *numbers(char *name) {
    unsigned char *set = calloc(MOST / 8 + 1, 1);
    FILE *f = fopen(name, "r");
    long i;
    while (f && fscanf(f, "%ld", &i) == 1)
        if (i > 0 && i < MOST) set[i >> 3] |= 1 << (i & 7);
    return set;
}

int main(int c, char **a) {
    want = numbers(a[1]);
    late = c > 2 ? numbers(a[2]) : 0;
    size_t cap = 1 << 27, have = 0, got;
    buf = malloc(cap + 1);
    setvbuf(stdout, 0, _IOFBF, 1 << 20);
    while ((got = fread(buf + have, 1, cap - have, stdin)) > 0 || have) {
        size_t was = have;
        have += got;
        buf[have] = 0;
        char *p = buf, *e = buf + have, *s, *t;
        while ((s = memmem(p, e - p, "<release id=\"", 13)) && (t = memmem(s, e - s, "</release>", 10))) {
            one(s + 13, t);
            p = t + 10;
        }
        size_t rest = e - p;
        if (!got && rest == was) break;
        memmove(buf, p, rest);
        have = rest;
        if (have == cap) { fprintf(stderr, "a release longer than the buffer\n"); return 1; }
        fprintf(stderr, "%ld releases, %ld kept, %ld videos\n", releases, kept, videos);
    }
    return 0;
}
