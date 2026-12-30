#!/bin/bash
export PATH=/usr/bin:/bin:/usr/sbin:/sbin; H=${0%/*}
mount -t tmpfs -o size=500m tmp /tmp
exec 2>&1
echo "== open $(nproc) processors"
i=0
for o in "max_open_zones=2" "max_open_zones=2,buffered_io" "max_open_zones=4" "max_open_zones=0"; do
	mkdir -p /tmp/z/$i
	echo "add id=$i,capacity_mb=32,zone_size_mb=4,conv_zones=0,base_dir=/tmp/z,$o" > /dev/zloop-control || echo "RESULT setup FAIL"
	echo "-- $o"
	for n in 3 8; do $H/errs /dev/zloop$i $n 10 4096; $H/errs /dev/zloop$i $n 10 262144; done
	[ $o = max_open_zones=0 ] || $H/race /dev/zloop$i 8 20 $(echo $o | tr -dc 0-9)
	echo "remove id=$i" > /dev/zloop-control; i=$((i+1))
done
dmesg | grep -vE "zloop: (Module|Added)" | sed 's/^\[[^]]*\] //; s/[0-9]\+/N/g' | sort | uniq -c | sort -rn | grep -iE "zloop|BUG|WARN|KASAN|possible|corrupt" | head -8
echo "RESULT failed write lines: $(dmesg | grep -c "failed write sector")"; echo "RESULT kernel log: $(dmesg | grep -ciE "BUG|WARNING:|KASAN|possible (recursive|circular)|INFO:|corrupt|inconsistent|stall|hung") warnings"
dmesg | grep -iE "BUG|WARNING:|KASAN|possible (recursive|circular)|INFO:|corrupt|inconsistent|stall|hung" | head -20
echo "== end"
