// Earliest release year of each recording: streams track, medium, release_country, release_unknown_country, release.
// Memory: arrays indexed by id. usage: mb3_years <dumpdir> <out.tsv>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#define MAXR 60000000u
#define MAXM 80000000u
#define MAXREL 8000000u
#define MAXRG 8000000u
static char buf[1<<22];
static FILE* op(const char*d,const char*n){ char p[512]; snprintf(p,512,"%s/%s",d,n); FILE*f=fopen(p,"rb"); if(!f){perror(p);exit(1);} setvbuf(f,NULL,_IOFBF,1<<20); return f; }
static char* line=NULL; static size_t cap=0;
int main(int c,char**v){
  uint16_t*relY=calloc(MAXREL,2); uint8_t*rgC=calloc(MAXRG,1), *relC=calloc(MAXREL,1); uint16_t*recA=calloc(MAXR,2); uint32_t*medRel=calloc(MAXM,4); uint16_t*recY=calloc(MAXR,2); uint8_t*recN=calloc(MAXR,1);
  ssize_t n; FILE*f=op(v[1],"release_country"); unsigned long k=0;
  while((n=getline(&line,&cap,f))>0){ char*p=line; unsigned r=strtoul(p,&p,10); p++; while(*p&&*p!='\t')p++; if(!*p)continue; p++; if(*p=='\\')continue; int y=atoi(p); if(y>=1890&&y<=2026&&r<MAXREL&&(!relY[r]||y<relY[r])) relY[r]=y; k++; } fclose(f);
  f=op(v[1],"release_unknown_country");
  while((n=getline(&line,&cap,f))>0){ char*p=line; unsigned r=strtoul(p,&p,10); if(*p!='\t')continue; p++; if(*p=='\\')continue; int y=atoi(p); if(y>=1890&&y<=2026&&r<MAXREL&&(!relY[r]||y<relY[r])) relY[r]=y; } fclose(f);
  fprintf(stderr,"release dates %lu\n",k);
  f=op(v[1],"release_group_secondary_type_join"); while((n=getline(&line,&cap,f))>0){ char*p=line; unsigned g=strtoul(p,&p,10); p++; int t=atoi(p); if(g<MAXRG&&(t==1||t==8||t==6)) rgC[g]=1; } fclose(f);
  f=op(v[1],"release"); while((n=getline(&line,&cap,f))>0){ char*p=line; unsigned r=strtoul(p,&p,10); int c=0; while(*p&&c<4){ if(*p=='\t')c++; p++; } unsigned g=strtoul(p,&p,10); if(r<MAXREL&&g<MAXRG) relC[r]=rgC[g]; } fclose(f);
  f=op(v[1],"medium"); unsigned mx=0; while((n=getline(&line,&cap,f))>0){ char*p=line; unsigned m=strtoul(p,&p,10); p++; unsigned r=strtoul(p,&p,10); if(m<MAXM&&r<MAXREL) medRel[m]=r; else mx++; } fclose(f);
  fprintf(stderr,"medium done, out of range %u\n",mx);
  f=op(v[1],"track"); unsigned long t=0,o=0; while((n=getline(&line,&cap,f))>0){ char*p=strchr(line,'\t'); if(!p)continue; p=strchr(p+1,'\t'); if(!p)continue; p++; unsigned rec=strtoul(p,&p,10); p++; unsigned med=strtoul(p,&p,10); t++; if(rec>=MAXR||med>=MAXM){o++;continue;} uint32_t rl=medRel[med]; if(!rl)continue; uint16_t y=relY[rl]; if(recN[rec]<255)recN[rec]++; if(y&&(!recA[rec]||y<recA[rec])) recA[rec]=y; if(y&&!relC[rl]&&(!recY[rec]||y<recY[rec])) recY[rec]=y; } fclose(f);
  fprintf(stderr,"tracks %lu out of range %lu\n",t,o);
  FILE*g=fopen(v[2],"wb"); fwrite(recY,2,MAXR,g); fclose(g); char p2[512]; snprintf(p2,512,"%s.any",v[2]); g=fopen(p2,"wb"); fwrite(recA,2,MAXR,g); fclose(g); snprintf(p2,512,"%s.n",v[2]); g=fopen(p2,"wb"); fwrite(recN,1,MAXR,g); fclose(g);
  return 0; }
