#!/bin/bash
# Runs only as init of a throwaway virtual machine. /tmp/img is a file on the guest's own tmpfs.
export PATH=/usr/bin:/bin:/usr/sbin:/sbin; H=${0%/*}
mount -t tmpfs -o size=500m tmp /tmp
exec 2>&1
echo "== hop $(nproc) processors"
truncate -s 200M /tmp/img; mkfs.ext4 -q -F /tmp/img; mkdir -p /tmp/ext /tmp/z; mount -o loop /tmp/img /tmp/ext
i=0
for c in "/tmp/z|2|" "/tmp/z|2|,buffered_io" "/tmp/z|4|" "/tmp/ext|2|" "/tmp/ext|4|"; do
	IFS='|' read B m O <<< "$c"
	mkdir -p $B/$i
	echo "add id=$i,capacity_mb=32,zone_size_mb=4,conv_zones=0,base_dir=$B,max_open_zones=$m$O" > /dev/zloop-control || echo "RESULT setup FAIL"
	echo "-- $c"
	for bs in 4096 262144; do $H/hop /dev/zloop$i 1 6 $bs $m; $H/hop /dev/zloop$i $m 10 $bs $m; $H/errs /dev/zloop$i $((m+1)) 6 $bs; done
	echo "remove id=$i" > /dev/zloop-control; i=$((i+1))
done
dmesg | grep "closed .* zones" | tail -1
echo "RESULT failed write lines: $(dmesg | grep -c "failed write sector")"; echo "RESULT kernel log: $(dmesg | grep -ciE "BUG|WARNING:|KASAN|possible (recursive|circular)|INFO:|corrupt|inconsistent|stall|hung") warnings"
dmesg | grep -iE "BUG|WARNING:|KASAN|possible (recursive|circular)|INFO:|corrupt|inconsistent|stall|hung" | head -20
echo "== end"
