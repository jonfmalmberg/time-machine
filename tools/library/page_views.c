/* Keeps from Wikimedia's file of page views the articles that are wanted.
   gcc -O3 -march=native -o page_views page_views.c;  bzcat pageviews-202611-user.bz2 | ./page_views want.tsv > 202611.tsv
   A line of the file: wiki, title, number of the page, desktop or mobile, views in the month, views by day. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
typedef struct { uint64_t h; long n; char *s; } Row;
static Row *T; static size_t M;
static uint64_t hash(const char *s, size_t n) { uint64_t h = 1469598103934665603ULL; for (size_t i = 0; i < n; i++) { h ^= (unsigned char)s[i]; h *= 1099511628211ULL; } return h ? h : 1; }
static Row *at(uint64_t h) { size_t i = h & (M - 1); while (T[i].h && T[i].h != h) i = (i + 1) & (M - 1); return T + i; }
int main(int c, char **v) {
  FILE *f = fopen(v[1], "r"); if (!f) return 1;
  M = 1 << 22; T = calloc(M, sizeof(Row));
  char *l = 0; size_t z = 0; ssize_t n; long lines = 0;
  while ((n = getline(&l, &z, f)) > 0) {
    char *a = strchr(l, '\t'); if (!a) continue; *a = ' '; char *b = strchr(a + 1, '\t'); size_t k = b ? (size_t)(b - l) : strcspn(l, "\r\n");
    uint64_t h = hash(l, k); Row *r = at(h); if (!r->h) { r->h = h; r->s = strndup(l, k); }
  }
  fclose(f);
  static char big[1 << 22]; setvbuf(stdin, big, _IOFBF, sizeof big);
  while ((n = getline(&l, &z, stdin)) > 0) {
    lines++;
    char *a = memchr(l, ' ', n); if (!a || a - l < 11 || memcmp(a - 10, ".wikipedia", 10)) continue;
    char *b = memchr(a + 1, ' ', l + n - a - 1); if (!b) continue;
    Row *r = at(hash(l, b - l)); if (!r->h) continue;
    char *p = memchr(b + 1, ' ', l + n - b - 1); if (!p) continue; p = memchr(p + 1, ' ', l + n - p - 1); if (!p) continue;
    r->n += atol(p + 1);
  }
  for (size_t i = 0; i < M; i++) if (T[i].h && T[i].n) { char *a = strchr(T[i].s, ' '); *a = '\t'; printf("%s\t%ld\n", T[i].s, T[i].n); }
  fprintf(stderr, "%ld lines\n", lines);
  return 0;
}
