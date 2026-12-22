// ==UserScript==
// @name         JAV-MultiTag
// @namespace    JAV-MultiTag
// @version 3.7.1-test.11
// @author       JAV-MultiTag
// @description  JAV-MultiTag 收藏、屏蔽、标记已下载; 屏蔽标签、屏蔽演员、同步收藏演员、新作品检测; Fc2ppv、可查看所有评论信息、相关清单; 支持云盘备份; 以图识图; 字幕搜索; JavDb|JavBus
// @license      MIT
// @icon64       data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAJ6klEQVR42u2bXWxc1RHHf3PO3W+v10kcJyEEQoCEBBGpaalUkpBQ1EolQEQh5Uu0UgUI2lRFtKi0Ei19aVUVHirahxb1C6jEA9CKUvoANFioKiSFNgKSkCiJEwKO82F77V3bu/eeM324a2OiALubtRNCj332wSvfe+c/M/+ZOXdGOP4ygNa2KXQtvQyxVyl+taALQWZySi7tV6RHMC+h7q/FQ9s3AR6Q2vbH/occ5yoWcAAdc5d9TVW+hfBpQVA0hiT+OAWX1H4nnvVVEX1o8OC2Px4r2wcAsCaA7ijfufR8Y83DYswaVFH1gDoQmYTmKWkC8VYFsSIGRFDvu73ztw0f2b5rXMbjABB/UZizZC0ET4qRmepdBGJqLvFxXB7Ui7GBeu2H6Npi31svTgZBJvm875h7wRpV+6wIWVUfgQScFksjEROoMiLirhg8uKN7XGYZJ7zCnMULIfEfEQqq3oFYTqulTsRYVYoQfqrYt7OHmnmP88OjIlKoaf40Ex5ArKqPRKQA9tHJ4c7nu5beLCZYqepOI7M/LgiBqovEBCvzXUtvBryBDVZE7kFVayx/mi8RVFVE7oENVgpzln0ekRdiAPgEAFALlyKC6uUG1WskltvzyVleEFC9xiisqmV28gkCQIhzxVUBwkJVmgZAJj6n24N04r5NJOZSc/iFgSAdzViAFUEVQnUntTKwIgRi8aqNQCGgCNLRVMgzIhSjCkaErkSOANOcHk6Yz4Wyq3IkGiFrEqRNgNPGnqNhAAzCUFRh3YzF3Nq1ggsyndiJ6Dm9LiAIw67CS8P7+UXvy/RUBsnbZEMgSGHOMm1IeFfh+/NX86MFawm9I1SPAKH6SUBMHwtYhJxNcqBS5MZdT7Cl/G5DINQNgBVDMRpj3YzFPLn4evqjETImwYgPidQzM8hQ8lVkghCnicxRwtr9t48e4YvbHmHMRzFH1aXUetFWxYhwa9cKQnVkbIIXh3q4bNsfWP3m73j86BvkTRLV2DSn5yc+/EiKZSAa5aJsF1fMOJ+Sr2DE1GnVdeEshOroCnJckOkkVM+IC/ne/ud4a/QIvdVh7t33HPurQ6SMPSmEaIij0mfb5qMNcJFpxN+MCKaGfKSeMR+RFEvCWKrqCL2rfXvyjoMa5SFT34WVpFgOhWX2VAYwInQEae47cw3tQQqLcO/81SxKz2DMRycFBI9iBP5b7gOt3waCRmJuVR2PHt7KFwqL6A1LfGXWhazML6CqnnNTMyj7EHMSIkGkjjabomdskGcGdpJrIArU7QJOPR02zeNH3+BXB7cwL5nHqTI3kefsZKEWAaY1ma8d8wqzgixOPXf1/J3e6jApE9TNQzbdNvv+Rm6cEMuzg7t4pzrMWakCOZPAoROsPN2VQNmHdA/v4849z9A9tI9CkJq6RGhy8VN0Y+RtkoWpDgIx6EmohYwIRVehpzKAwdBmEw2nwg0DMDkxcuqpajSlQe+j5LEipEwAGhNho6v58z/xWCDwiamL7QKJQPEqHwiEAl6bV0FTAFgDxVGDiDI377Cm9cmvCJQrwpFhSyalZBKKm4Izq6AZrQyOGtYvL3P76iGWzQ0JjH7oy8amCE5gaNTQvSvNg893sPdognzatxyExqpBiTV//7oB7ruqHxyELmb/0AtWtKWBzogSpD0H+xNc95s5bO5JkU+31hLqrwZrZn/18jJP3XmQ4bIhk1TKFYPzMDPnKVUkPlhvIQ6hEzpyjrcOJln14BlUIoM1imqraogG2FhQ7lg1hHNCOqm8sCPDJQ+cwcU/m89jW9rIpRX1sfm2aicDpThiWTK/ytXLy5TGBCutLKLqJKTQCXPaHUvnVVEHIxXh7idnsf1gkncGA77zxCwO9AekEq3Tznv3j6/5uYWVia6NaQVgoho0MQ8gEHlhLBSSVkkGSiUSqtHU5kLWTEUZXaf5J61yaMiy+3ACBDqynh9fOUAh47EG7rtigHNmR4xF0vIXbKrxNV87kGz5yWPQSFyuOuH3L+e5dNkog0OWmy4ucel5Y1QdnDs7YqQqsYW0stJzQi7lefdIwF+25silFKcnwQWch46M50+b23h4UzsdhQjnYV4hYuGsiHJFWtY7M1HpCRRyjtALdz7eSW8xIBW0lmMarwYtPP16jkMDCRbMjMilPN7HJiotrvRKVaF7Z5bbHpvNpp1ZCpmTnAhNaEdgcMTQnvac0xkRmNafAo4nXXuOJLBGaUtNTSrcfDVoYreoRKY1wh/Hrq2BVBD/3U9Rydl0NegwiIG0Cce78ppyAQXEGAgS4P37gNApFPzEADAGLQ2jYjCzOlFrm3tLGx8140dG0IF+JJOBZCoGYppW0FSHSWmY5NrLyWy4EXvOIsTa5vUvBi2XqP57M6OP/BZ34ACSy00bCI1xgDHo8DDZOzaS23gXhBEa1dK/KAJjm0pUxRgkm8X19jJ090bC17dOGwj1A2AMWiqRXPt5Cg/9Gh0cRNIZdHQEdQ7T0YGWy833WUURUijgdu9m4Os3QbUa596qU/xGqUHzz1x3A4QhpDNUN/+Lga9ez+DN1zL2t6djrY03mzW6Ewl0aAi7ZAmptZejpVIMAJwCAIhAFGE6OwkWnQfOwegIpZ//BLd3N66vj9IDP8X19kIy2bzWRECV4KLlTN87xYYOBISJZN85tFqBIIEkEhBWIQyRE62EVBFjTzEAVCGRwB89int7PxiDtLeT+8a3kXwerCV7+zexZ52FVirN84AqGEO4Y/spGAZFIAwZe/opEitXo4cPk/7SlSRWfAbCELvgbHRkpDm/VQXnkGwWf+AA1U3PI9nstEQBm2rrvEsw6Y/sc1NF0mmibW9iCh0kL1kJYxUkm8O0t6Njo82TlrVIPo9Wqwz/8F6i7W9MNQBaO2catKnc7BuMkbn1NvpJEFDt/ge+7yBm3hmYbCZ+0GY1L4KOjhBufoXS/T8g3PIK0pafau2riIiq7pBC19KHxNiN8YwAti5XAHR4CMm1YeefCTZo/qRO4rTaHXgbrEEy02L68eyAd79svlna2lokqJ5wsiLWxuETpisFnmiWFthg2+e8+ZoRc5Gq93VZwbEWIdJcp+xEt6tOecZ3jPaNV//6UN+FKyxs02Sus2SM/TLq/funSBqp5fU9QerdTKvg4w/rxVjrvf9utdy9ddLM0NKXROxpPjWikYgNVN0/i33bVx8zM+RuUdWiiAniGcHTTngXT45pEdwt75sZAqTYt3OviFsfj5YZCxqdXpo3tjY2t77Yt3Pv+CiteW/AcE0Qz9NF61TpF2ODGggf50kSDxqJsYEq/RCti2VcE4zLNYnx93lYE1TKr+5JZjr/LCLLxdhFMkHx6ibR/Kk+OutBjIgRMdao127v/Pqhwzte+5DR2f8PT38ix+f/B2I+yimQXkueAAAAAElFTkSuQmCC
// @icon         data:image/png;base64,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
// @match        https://javdb.com/*
// @match        https://www.javbus.com/*
// @match        https://*.javday.app/*
// @match        https://javday.app/*
// @match        https://www.jav321.com/*
// @match        https://jav321.com/*
// @match        https://javranking.cc/*
// @match        https://www.javranking.cc/*
// @match        https://fd2ppv.cc/*
// @match        https://www.fd2ppv.cc/*
// @match        https://fc2db.net/*
// @match        https://www.fc2db.net/*
// @match        https://sukebei.nyaa.si/*
// V2.7.0 多站点：AVBase 站点启用（原仅作 D8 发行日期数据源）
// @match        https://avbase.net/*
// @match        https://www.avbase.net/*
// @match        https://www.javlibrary.com/*
// @match        https://javlibrary.com/*
// @match        https://jinjier.art/*
// @match        https://www.jinjier.art/*
// @match        https://fc2cmadb.com/*
// @match        https://www.fc2cmadb.com/*
// @match        https://manko.fun/*
// @match        https://www.manko.fun/*
// @match        https://sehuatang.net/*
// @match        https://www.sehuatang.net/*
// @match        https://u3c3.com/*
// @match        https://www.u3c3.com/*
// @match        https://u9a9.com/*
// @match        https://www.u9a9.com/*
// V2.7.2 多站点：OneJAV 纳入（用户 m01098 拍板）
// @match        https://onejav.com/*
// @match        https://www.onejav.com/*
// @include      https://javdb*.com/*
// @include      https://*javbus*/*
// @include      https://*javsee*/*
// @include      https://*seejav*/*
// @include      https://javtrailers.com/*
// @include      https://subtitlecat.com/*
/* G-1（用户 m04390「需要将所有站点域名下的所有子域名包含在内！实现所有站点全域的番号链接化」）：
   上面每条 @match 只钉住「裸域 + www」，漏掉 avbase 的 m.avbase.net、javlibrary 的
   www.javlibrary.com/cn 之外的语种子域、sehuatang 的 bbs./www. 等一切其它子域。
   这里按站点逐个补一条通配 @include，覆盖「任意子域」（`*域名/*` 同时匹配裸域与任意子域）。
   刻意不再区分 forum / actresses 等路径 —— 原 6 条 @exclude 已按用户口径删除，
   论坛、女优列表页同样要跑番号链接化（javbus 论坛帖里全是番号，正是用户 m04390 点名要覆盖的场景）。 */
// @include      https://*javdb.com/*
// @include      https://*javday.app/*
// @include      https://*jav321.com/*
// @include      https://*javranking.cc/*
// @include      https://*fd2ppv.cc/*
// @include      https://*fc2db.net/*
// @include      https://*sukebei.nyaa.si/*
// @include      https://*avbase.net/*
// @include      https://*javlibrary.com/*
// @include      https://*jinjier.art/*
// @include      https://*fc2cmadb.com/*
// @include      https://*manko.fun/*
// @include      https://*sehuatang.net/*
// @include      https://*u3c3.com/*
// @include      https://*u9a9.com/*
// @include      https://*onejav.com/*
// @require      https://update.greasyfork.org/scripts/515994/1478507/gh_2215_make_GM_xhr_more_parallel_again.js
// @require      https://cdn.jsdelivr.net/npm/jquery@3.7.1/dist/jquery.min.js
// @require      https://cdn.jsdelivr.net/npm/layui-layer@1.0.9/dist/layer.min.js
// @require      https://cdn.jsdelivr.net/npm/localforage@1.10.0/dist/localforage.min.js
// @require      https://cdn.jsdelivr.net/npm/tabulator-tables@6.3.1/dist/js/tabulator.min.js
// @require      https://cdn.jsdelivr.net/npm/blueimp-md5@2.19.0/js/md5.min.js
// @require      https://cdn.jsdelivr.net/npm/toastify-js@1.12.0/src/toastify.min.js
// @require      https://cdn.jsdelivr.net/npm/viewerjs@1.11.1/dist/viewer.min.js
// @connect      xunlei.com
// @connect      ja.wikipedia.org
// @connect      beta.magnet.pics
// @connect      jdforrepam.com
// @connect      cc3001.dmm.co.jp
// @connect      cc3001.dmm.com
// @connect      www.dmm.co.jp
// @connect      www.dmm.com
// @connect      api.dmm.com
// @connect      special.dmm.co.jp
// @connect      adult.contents.fc2.com
// @connect      fc2ppvdb.com
// @connect      123av.com
// @connect      u3c3.com
// @connect      u9a9.com
// @connect      btsow.lol
// @connect      sukebei.nyaa.si
// @connect      translate-pa.googleapis.com
// @connect      translate.googleapis.com
// @connect      javstore.net
// @connect      missav.live
// @connect      jable.tv
// @connect      www.av.gl
// @connect      jav.rs
// @connect      javtrailers.com
// @connect      javdb.com
// @connect      javbus.com
// @connect      supjav.com
// @connect      115.com
// @connect      127.0.0.1
// @connect      *
// @grant        GM_xmlhttpRequest
// @grant        GM_openInTab
// @grant        unsafeWindow
// @grant        GM_setClipboard
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addValueChangeListener
// @downloadURL  https://github.com/mangorees/JAV-MultiTag/releases/latest/download/JAV-MultiTag.user.js
// @updateURL    https://github.com/mangorees/JAV-MultiTag/releases/latest/download/JAV-MultiTag.meta.js
// @run-at       document-idle
// 更新通道：本项目自有 GitHub Release（V3.6.0 起，用户 m02394 定 B 方案）
// V3.2.2 用户 m04057：本脚本 fork 自 JAV-JHS，原 @downloadURL/@updateURL 指向 greasyfork 558525，
// TM 会提示「可更新」并在点击后把本脚本覆盖成 JAV-JHS v3.3.6.031，故当时删除了两条更新元数据。
// 现改为本项目固定附件名：TM 先取 JAV-MultiTag.meta.js 比对 @version，有新版本才拉
// JAV-MultiTag.user.js，全程不触碰上游脚本。两个附件名不带版本号，故 Release 换代不用改本文件。
// ==/UserScript==
