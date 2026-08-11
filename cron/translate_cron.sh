#!/bin/bash

# 定时翻译动画新闻脚本
# 每天北京时间 9:30、15:30、21:30 执行（在抓取任务之后）

# cron 环境 PATH 精简，必须显式加上 Homebrew 路径，否则找不到 node
export PATH="/opt/homebrew/bin:/opt/homebrew/sbin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"

# node 不在 /opt/homebrew/bin（未 link），用稳定的 opt 绝对路径
NODE_BIN="/opt/homebrew/opt/node@24/bin/node"

cd /Users/ike/Documents/animenews || exit 1

# 设置环境变量
export NODE_ENV=production

# 记录日志
echo "[$(date '+%Y-%m-%d %H:%M:%S')] 开始执行翻译任务..." >> cron/translate_cron.log

# 运行翻译脚本
"$NODE_BIN" cron/translate_job.js

# 检查是否成功
if [ $? -eq 0 ]; then
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] 翻译任务成功完成。" >> cron/translate_cron.log
else
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] 翻译任务失败！" >> cron/translate_cron.log
fi
