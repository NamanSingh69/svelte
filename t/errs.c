// Each thread writes its own zone sequentially and resets it when it is full.
// After a failed write it reads the write pointer with a zone report: until then the block layer rejects all writes to the zone.
#define _GNU_SOURCE
#include <fcntl.h>
#include <errno.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>
#include <sys/ioctl.h>
#include <linux/blkzoned.h>
#define ZSECT 8192ULL
static int fd, secs, bs; static long w[64], e[64]; static int err[64];
static void *run(void *a){
	int z=(long)a; void *b; time_t end=time(0)+secs; off_t o=0; struct blk_zone_range r={z*ZSECT,ZSECT};
	posix_memalign(&b,4096,bs); memset(b,z,bs); ioctl(fd,BLKRESETZONE,&r);
	while(time(0)<end){
		if(pwrite(fd,b,bs,z*ZSECT*512+o)==bs) o+=bs; else {
			struct { struct blk_zone_report h; struct blk_zone z; } rep; memset(&rep,0,sizeof rep);
			e[z]++; err[z]=errno; rep.h.sector=z*ZSECT; rep.h.nr_zones=1;
			if(ioctl(fd,BLKREPORTZONE,&rep)) perror("report"); else o=rep.z.cond==BLK_ZONE_COND_EMPTY?0:(rep.z.wp-z*ZSECT)*512;
		}
		w[z]++;
		if(o==ZSECT*512){ioctl(fd,BLKRESETZONE,&r); o=0;}
	}
	return 0;
}
int main(int c,char**v){
	pthread_t t[64]; long n=0,f=0; int er=0, nz=atoi(v[2]); secs=atoi(v[3]); bs=atoi(v[4]);
	fd=open(v[1],O_RDWR|O_DIRECT); if(fd<0){perror("open");return 1;}
	for(long i=0;i<nz;i++)pthread_create(&t[i],0,run,(void*)i);
	for(int i=0;i<nz;i++){pthread_join(t[i],0);n+=w[i];f+=e[i];if(err[i])er=err[i];}
	printf("RESULT %d writers, %d bytes: writes %ld failed %ld (%.1f %%) %s\n",nz,bs,n,f,100.0*f/n,er?strerror(er):"");
	return 0;
}
