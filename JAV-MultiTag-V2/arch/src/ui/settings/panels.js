                                                <div id="base-panel" class="content-panel" style="display: ${"base-panel" === defaultActivePanel ? "block" : "none"};"><!-- S3-MENU:base-panel -->
                            <div class="setting-item">
                                                    <span class="setting-label">
                                                        <span data-tip="点击封面的打开方式,弹窗|新窗口">❓ </span>弹窗方式打开页面:
                                                    </span>
                                                    <div class="form-content" style="text-align: right;">
                                                         <input type="checkbox" id="dialogOpenDetail" class="mini-switch">
                                                    </div>
                                                </div>
                            <div class="setting-item">
                                                    <span class="setting-label">鉴定后立即关闭页面:</span>
                                                    <div class="form-content" style="text-align: right;">
                                                        <input type="checkbox" id="needClosePage" class="mini-switch">
                                                    </div>
                                                </div>
                        </div>
                        <div id="state-panel" class="content-panel" style="display: ${"state-panel" === defaultActivePanel ? "block" : "none"};"><!-- S3-MENU:state-panel -->
                            <div class="jv-group-title">🏷 已鉴定标签与鉴定操作</div>
                            <div class="setting-item">
                                                            <span class="setting-label">已鉴定标签展示位置:</span>
                                                            <div class="form-content">
                                                                <select id="tagPosition">
                                                                    <option value="rightTop">右上</option>
                                                                    <option value="leftTop">左上</option>
                                                                </select>
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">已鉴定内容处理方式:</span>
                                                            <div class="form-content">
                                                                <select id="movieShowType">
                                                                    <option value="hide">隐藏</option>
                                                                    <option value="visibility">透明</option>
                                                                </select>
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label" style="display:flex; align-items:center; gap:5px">
                                                                鉴定补录演员信息 <span data-tip="在列表页进行鉴定是获取不到演员名称的, 开启后, 额外解析详情页补录演员名称, 因发请求解析费时, 会被以往慢1秒左右">❓</span>
                                                            </span>
                                                            <div class="form-content">
                                                                <input type="checkbox" id="enableSaveActressCarInfo" class="mini-switch">
                                                            </div>
                                                        </div>
                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>
                            <div class="jv-group-title">🔘 列表页功能按钮（打开待鉴定 / 打开已收藏）</div>
                            <div class="setting-item" style="margin-top:10px">
                                                            <span class="setting-label">
                                                                🔘 列表页功能按钮（打开待鉴定 / 打开已收藏）
                                                            </span>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">按钮-打开待鉴定:</span>
                                                            <div class="form-content">
                                                                <input type="checkbox" id="showWaitCheckBtn" class="mini-switch">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">按钮-打开已收藏:</span>
                                                            <div class="form-content">
                                                                <input type="checkbox" id="showWaitDownBtn" class="mini-switch">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">打开待鉴定|已收藏 窗口数:</span>
                                                            <div class="form-content">
                                                                <input type="number" id="waitCheckCount" min="1" max="20" style="width: 100%;">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">随机打开已收藏:</span>
                                                            <div class="form-content">
                                                                <input type="checkbox" id="randomOpenWaitDown" class="mini-switch">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                    <span class="setting-label"><span data-tip="详情页标签标题前加【六态】前缀，默认关；零网络请求。">❓ </span>详情页标题状态前缀:</span>
                                                    <div class="form-content" style="text-align: right;">
                                                        <input type="checkbox" id="showTitleStatePrefix" class="mini-switch">
                                                    </div>
                                                </div>
                        </div>
                        <div id="match-panel" class="content-panel" style="display: ${"match-panel" === defaultActivePanel ? "block" : "none"};"><!-- S3-MENU:match-panel -->
                            <div class="jv-group-title">🎬 EMBY 查重（服务器连接）</div>
                            <div class="setting-item">
                                                            <span class="setting-label" style="display:flex; align-items:center; gap:5px">
                                                                启用 EMBY 查重 <span data-tip="开启后按番号向 EMBY 查询是否已入库；未配置/连不上时静默跳过，不影响其它功能">❓</span>
                                                            </span>
                                                            <div class="form-content">
                                                                <input type="checkbox" id="embyEnable" class="mini-switch">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">EMBY 服务器地址:</span>
                                                            <div class="form-content wide">
                                                                <input type="text" id="embyServerUrl" placeholder="http://127.0.0.1:8096" style="width:100%">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label" style="display:flex; align-items:center; gap:5px">
                                                                EMBY 地址自动探测 <span data-tip="换网络后 EMBY 的局域网地址会变。开启 EMBY 查重后，脚本会在后台依次试「服务器地址 + 候选表」，第一个能连上的自动采用并回写。不填 apiKey 也能探测（只验证能否连通）。">❓</span>
                                                            </span>
                                                            <div class="form-content wide">
                                                                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap">
                                                                    <a id="embyRedetectBtn" class="menu-btn" style="background-color:#4b6a88"><span>立即重新探测</span></a>
                                                                    <a id="embyClearCandBtn" class="menu-btn" style="background-color:#6b6b6b"><span>清空候选</span></a>
                                                                    <span id="embyCandHint" style="font-size:12px; color:#6b6b6b"></span>
                                                                </div>
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">EMBY API 密钥:</span>
                                                            <div class="form-content wide">
                                                                <input type="password" id="embyApiKey" placeholder="运行时填写，不写入脚本" style="width:100%">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label" style="display:flex; align-items:center; gap:5px">
                                                                多连接（每行一个） <span data-tip="每行格式：名称|服务器地址|API路径|密钥。启用后按行顺序依次查找，第一个命中的连接生效；留空则用上面的单连接设置（旧行为）。">❓</span>
                                                            </span>
                                                            <div class="form-content wide">
                                                                <textarea id="embyConnections" rows="3" placeholder="家里|http://192.168.1.10:8096|/emby/Items|可留空" style="width:100%"></textarea>
                                                                <div id="embyConnHint" style="font-size:12px;color:#6b6b6b"></div>
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label" style="display:flex; align-items:center; gap:5px">
                                                                入库筛选 <span data-tip="仅影响列表页卡片显隐：不选=不筛选；仅已入库=隐藏未命中；仅未入库=隐藏命中。不影响任何番号数据。">❓</span>
                                                            </span>
                                                            <div class="form-content">
                                                                <select id="embyLibFilter">
                                                                    <option value="">不筛选（默认）</option>
                                                                    <option value="in">仅显示已入库</option>
                                                                    <option value="out">仅显示未入库</option>
                                                                </select>
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label" style="display:flex; align-items:center; gap:5px">
                                                                EMBY API 路径 <span data-tip="默认走 /emby/Items；若你的反代把 /emby 去掉了，选 /Items">❓</span>
                                                            </span>
                                                            <div class="form-content">
                                                                <select id="embyApiPath">
                                                                    <option value="">/emby/Items（默认）</option>
                                                                    <option value="/Items">/Items</option>
                                                                </select>
                                                            </div>
                                                        </div>
                            <div class="jv-group-title">⬇️ 115 离线下载</div>
                            <!-- t41 ④（285 §5.2）：115 视频匹配总开关由悬停浮层迁到本组开头；悬停那份已删，id 全文档恒 1 份 -->
                            <div class="setting-item">
                                                            <span class="setting-label">启用115视频匹配: </span>
                                                            <div class="form-content">
                                                                <input type="checkbox" id="enable115Match" class="mini-switch">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label" style="display:flex; align-items:center; gap:5px">
                                                                115 离线保存目录 <span data-tip="填 115 网盘的离线目录名，留空则用网盘默认离线目录；支持 {ny}(番号) 与 {date}(日期) 占位。目录不存在时会自动创建。">❓</span>
                                                            </span>
                                                            <div class="form-content wide">
                                                                <input type="text" id="savePath115" placeholder="留空=默认离线目录" style="width:100%">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label" style="display:flex; align-items:center; gap:5px">
                                                                115 离线目录 ID <span data-tip="填入 115 网盘目录的数字 cid（如 12345678）；留空则按上面的目录名查找/自动创建。填了目录 ID 时优先使用它。">❓</span>
                                                            </span>
                                                            <div class="form-content wide">
                                                                <input type="text" id="savePath115Id" placeholder="留空=按目录名查找" inputmode="numeric" style="width:100%">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label" style="display:flex; align-items:center; gap:5px">
                                                                115 重命名模板 <span data-tip="留空=不改名。可用 \${code}(番号) \${title}(标题) \${actors}(演员) \${suffix}(分段/清晰度后缀)；自动保留扩展名，非法字符会被移除。">❓</span>
                                                            </span>
                                                            <div class="form-content wide">
                                                                <input type="text" id="renameTemplate115" placeholder="例：\${code} \${title}" style="width:100%">
                                                            </div>
                                                        </div>
                            <!-- V3.7.1-test.3 t49 F-1：115 跨页缓存开关（按 location.origin 分键的持久化缓存；默认开）+ 清空本 origin 槽 -->
                            <div class="setting-item">
                                                            <span class="setting-label">115 跨页缓存: </span>
                                                            <div class="form-content">
                                                                <input type="checkbox" id="enable115PersistCache" class="mini-switch">
                                                            </div>
                                                        </div>
                            <div class="setting-item jv-btn-block">
                                                            <span class="setting-label">跨页缓存管理</span>
                                                            <div class="jv-btn-row">
                                                                <a id="jv115PersistClearBtn" class="menu-btn" style="background-color:#4b6a88"><span>清空本站 115 查重缓存</span></a>
                                                            </div>
                                                        </div>
                            <div class="jv-group-title">🏠 本地番号清单（原 Jellyfin 的本地番号查重）</div>
                            <div class="setting-item"><span class="setting-label">🏠 本地番号清单查重:</span><div class="form-content"><input type="checkbox" id="localCodeEnable" class="mini-switch" data-tip="开启后，命中本地番号清单的链接显示 L 标记（默认关）"></div></div>
                            <div class="setting-item"><span class="setting-label">🔒 有其他标记时仍显示 L:</span><div class="form-content"><input type="checkbox" id="forceShowLocalBtn" class="mini-switch" data-tip="番号已有六态标记时，命中本地清单仍强制显示 L（默认关）"></div></div>
                            <div class="setting-item"><span class="setting-label">📋 本地番号清单:</span><div class="form-content"><textarea id="localCodeList" rows="3" placeholder="逗号/分号/空白/换行分隔，如 ABP-340, fc2-1234567"></textarea></div></div>
                        </div>
                        <div id="filter-panel" class="content-panel" style="display: ${"filter-panel" === defaultActivePanel ? "block" : "none"};"><!-- S3-MENU:filter-panel -->
                            <div class="jv-group-title">🚫 划词屏蔽（详情页/评论区选中文字右键加入屏蔽词）</div>
                            <div class="setting-item">
                                                            <span class="setting-label">
                                                                 启用划词屏蔽 <span data-tip="视频详情页中, 标题或评论区选中文字, 按右键可快捷加入屏蔽词">❓ </span>
                                                            </span>
                                                            <div style="display: flex">
                                                                <input type="checkbox" id="enableTitleSelectFilter" class="mini-switch">
                                                            </div>
                                                        </div>
                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>
                            <div class="jv-group-title">💬 评论区屏蔽词</div>
                            <div id="reviewKeywordContainer">
                                                            <div class="setting-item">
                                                                <span class="setting-label">评论区屏蔽词:</span>
                                                                <div style="display: flex">
                                                                    <input type="text" class="keyword-input" placeholder="添加屏蔽词">
                                                                    <button class="add-tag-btn">添加</button>
                                                                </div>
                                                            </div>
                                                            <div class="tag-box"> </div>
                                                        </div>
                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>
                            <div class="jv-group-title">🎬 视频标题屏蔽词</div>
                            <div id="filterKeywordContainer">
                                                            <div class="setting-item">
                                                                <span class="setting-label">视频标题屏蔽词:</span>
                                                                <div style="display: flex">
                                                                    <input type="text" class="keyword-input" placeholder="添加屏蔽词">
                                                                    <button class="add-tag-btn">添加</button>
                                                                </div>
                                                            </div>
                                                            <div class="tag-box"> </div>
                                                        </div>
                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>
                            <div class="jv-group-title">🔢 番号前缀规则屏蔽</div>
                            <div id="codeRuleContainer">
                                                            <div class="setting-item">
                                                                <span class="setting-label">番号规则屏蔽:</span>
                                                                <div style="display: flex">
                                                                    <input type="text" class="keyword-input" placeholder="添加番号前缀规则,如 ABC 或 123ABC">
                                                                    <button class="add-tag-btn">添加</button>
                                                                </div>
                                                            </div>
                                                            <div class="tag-box"> </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">
                                                                <span data-tip="默认关闭（与旧行为一致）：命中「番号规则屏蔽」的卡片会被隐藏。勾选后不再隐藏，只保留判定不隐藏效果。">❓ </span> 显示「番号规则屏蔽」命中的卡片:
                                                            </span>
                                                            <div style="display: flex">
                                                                <input type="checkbox" id="showCodeRuleItem" class="mini-switch">
                                                            </div>
                                                        </div>
                        </div>
                        <div id="translate-panel" class="content-panel" style="display: ${"translate-panel" === defaultActivePanel ? "block" : "none"};"><!-- S3-MENU:translate-panel -->
                            <div class="jv-group-title">🌐 翻译（标题翻译）</div>
                            <div class="setting-item">
                                                            <span class="setting-label">启用标题翻译:</span>
                                                            <div class="form-content" style="text-align: right;">
                                                                <input type="checkbox" id="translateTitle" class="mini-switch">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">翻译引擎:</span>
                                                            <div class="form-content" style="text-align: right;">
                                                                <select id="translateEngine">
                                                                    <option value="google">Google</option>
                                                                    <option value="deepseek">DeepSeek</option>
                                                                    <option value="openai">OpenAI</option>
                                                                    <option value="deepl">DeepL</option>
                                                                    <option value="custom">自定义 (OpenAI 兼容)</option>
                                                                </select>
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">翻译备选引擎:</span>
                                                            <div class="form-content" style="text-align: right;">
                                                                <input type="text" id="translateEngineFallback" placeholder="google,deepl">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">翻译 API Key (Google):</span>
                                                            <div class="form-content" style="text-align: right;">
                                                                <input type="password" id="translateApiKey" autocomplete="off">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">翻译 API Key (DeepSeek):</span>
                                                            <div class="form-content" style="text-align: right;">
                                                                <input type="password" id="translateDeepseekApiKey" autocomplete="off">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">翻译 API Key (OpenAI):</span>
                                                            <div class="form-content" style="text-align: right;">
                                                                <input type="password" id="translateOpenaiApiKey" autocomplete="off">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">翻译 API Key (DeepL):</span>
                                                            <div class="form-content" style="text-align: right;">
                                                                <input type="password" id="translateDeeplApiKey" autocomplete="off">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">自定义端点地址:</span>
                                                            <div class="form-content" style="text-align: right;">
                                                                <input type="text" id="translateCustomEndpoint" autocomplete="off" placeholder="https://relay.example.com/v1">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">自定义模型:</span>
                                                            <div class="form-content" style="text-align: right;">
                                                                <input type="text" id="translateCustomModel" autocomplete="off" placeholder="gpt-4o-mini">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">翻译 API Key (自定义):</span>
                                                            <div class="form-content" style="text-align: right;">
                                                                <input type="password" id="translateCustomApiKey" autocomplete="off">
                                                            </div>
                                                        </div>
                        </div>
                        <div id="site-panel" class="content-panel" style="display: ${"site-panel" === defaultActivePanel ? "block" : "none"};"><!-- S3-MENU:site-panel -->
                            <div class="jv-group-title">🖼 封面加载失败换源</div>
                            <div class="setting-item">
                                                            <span class="setting-label">封面换源链:</span>
                                                            <div style="display: flex; flex-direction: column; gap: 6px; width: 100%;">
                                                                <textarea id="coverFallbackChain" rows="3" style="width:100%;box-sizing:border-box" placeholder="封面加载失败时的备用图地址,逗号或换行分隔,用 \${code} 代表番号;留空则不换源"></textarea>
                                                                <span style="font-size:12px;color:#6b6b6b">示例: https://example.com/cover/\${code}.jpg</span>
                                                            </div>
                                                        </div>
                            <div class="jv-group-title">🌐 站点域名（留空=用脚本内置默认）</div>
                            <div class="setting-item">
                                                            <span class="setting-label">域名 - MissAv:</span>
                                                            <div class="form-content">
                                                                <input id="missAvUrl">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">域名 - Jable:</span>
                                                            <div class="form-content">
                                                                <input id="jableUrl">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">域名 - Avgle:</span>
                                                            <div class="form-content">
                                                                <input id="avgleUrl">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">域名 - JavTrailer:</span>
                                                            <div class="form-content">
                                                                <input id="javTrailersUrl">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">域名 - 123Av:</span>
                                                            <div class="form-content">
                                                                <input id="av123Url">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">域名 - JavDb:</span>
                                                            <div class="form-content">
                                                                <input id="javDbUrl">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">域名 - JavBus:</span>
                                                            <div class="form-content">
                                                                <input id="javBusUrl">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">域名 - SupJav:</span>
                                                            <div class="form-content">
                                                                <input id="supJavUrl">
                                                            </div>
                                                        </div>
                            <!-- §S 番号跳转配置：3 跳转模板({code}占位) + 3 颜色 -->
                            <div class="jv-group-title">🔗 番号跳转与配色（模板 / 次站 / 颜色 / 修饰键 / 连击）</div>
                            <div class="setting-item"><span class="setting-label">🔗 主站跳转模板:</span><div class="form-content"><input id="jvLinkOpenSite" data-tip="【主站跳转模板】左键（或 Ctrl+左键）点番号时去哪个站。用 \${code} 代表番号，例如 https://javdb.com/search?q=\${code}。默认 javbus。" placeholder="https://www.javbus.com/\${code}"></div></div>
                            <div class="setting-item"><span class="setting-label">🔗 次站跳转模板(Shift):</span><div class="form-content"><input id="jvLinkSecondarySite" data-tip="【次站跳转模板】Shift+左键点番号时去哪个站。用 \${code} 代表番号，例如 https://www.javbus.com/\${code}。默认 javdb。" placeholder="https://javdb.com/search?q=\${code}"></div></div>
                            <div class="setting-item"><span class="setting-label">🔗 FC2跳转模板:</span><div class="form-content"><input id="jvLinkFc2Site" data-tip="【FC2 跳转模板】命中「FC2 番号正则」的番号用这个模板打开。\${code} 在这里是裸数字（FC2-PPV-5010278 → 5010278，对齐上游 JEL），所以模板写 https://fc2cmadb.com/articles/\${code} 才会落到作品页；写成 ?q=\${code} 会 404。默认 fc2cmadb。" placeholder="https://fc2cmadb.com/articles/\${code}"></div></div>
                            <div class="setting-item"><span class="setting-label">🎨 链接颜色:</span><div class="form-content"><input type="color" id="jvLinkColor" data-tip="【番号链接色】未命中 EMBY、也未访问过的番号用这个颜色。默认 #236ED0（蓝）。"></div></div>
                            <div class="setting-item"><span class="setting-label">🎨 已访问颜色:</span><div class="form-content"><input type="color" id="jvLinkVisitedColor" data-tip="【已访问颜色】点过一次番号之后改用这个颜色。默认 #424F5F（灰蓝）。"></div></div>
                            <div class="setting-item"><span class="setting-label" style="display:flex; align-items:center; gap:5px">🔗 番号文本可点击 <span data-tip="开启后卡片与详情页标题里的番号文字本身可点，效果对齐 Jellyfin 番号过滤；关闭则只保留旁边的胶囊。">❓</span></span><div class="form-content"><input type="checkbox" id="enableTitleCodeLink" class="mini-switch"></div></div>
                            <div class="setting-item"><span class="setting-label" style="display:flex; align-items:center; gap:5px">⚡ 加载时自动渲染番号链接 <span data-tip="默认开启：页面一加载就渲染胶囊/番号彩链，无需先按连击键（默认 ee）。取消勾选即回到「按连击键才渲染」的旧行为，改动即时生效、不弹提示。">❓</span></span><div class="form-content"><input type="checkbox" id="autoRenderLinks" class="mini-switch"></div></div>
                            <div class="setting-item"><span class="setting-label" style="display:flex; align-items:center; gap:5px">🔗 显示番号胶囊 <span data-tip="默认关闭（对齐 058 决策 #1 条款2）：番号本体已可直接点击，旁边不再重复显示「🔗 番号 ⚪」胶囊。打开后恢复旧胶囊，六态牌子仍跟在番号后。">❓</span></span><div class="form-content"><input type="checkbox" id="capsuleEnabled" class="mini-switch"></div></div>
                            <div class="jv-group-title">🧭 跳转与连击（新标签 / 修饰键 / FC2 / 连击窗口）</div>
                            <div class="setting-item"><span class="setting-label">📂 番号跳转复用同名标签:</span><div class="form-content"><input type="checkbox" id="openLinkInSameTab" class="mini-switch" data-tip="【默认关，与 Jellyfin 番号过滤一致】关闭时每点一个番号都新开一个标签，之前打开的页面都留着；勾选后同站点的番号会依次复用同一个标签（省标签，但后点的会顶掉前一个）。"></div></div>
                            <div class="setting-item"><span class="setting-label">🖱 当前页修饰键:</span><div class="form-content"><select id="selfModKey" data-tip="【当前页修饰键】按住这个键再点番号 = 主站模板 + 新标签在后台打开（与 JEL 脚本一致）。默认 Ctrl（同时兼容 Meta/⌘）。它<strong>不</strong>决定跳哪个站，跳站由「主站/次站模板」决定。"><option value="ctrl">Ctrl（默认，含 Meta）</option><option value="shift">Shift</option><option value="alt">Alt</option><option value="meta">Meta</option></select></div></div>
                            <div class="setting-item"><span class="setting-label">🖱 次站修饰键:</span><div class="form-content"><select id="secondaryModKey" data-tip="【次站修饰键】按住这个键再点番号 = 用「次站跳转模板」打开。默认 Shift。例：主站 javdb、次站 javbus，则 Shift+左键去 javbus 查同一番号。"><option value="shift">Shift（默认）</option><option value="ctrl">Ctrl（含 Meta）</option><option value="alt">Alt</option><option value="meta">Meta</option></select></div></div>
                            <div class="setting-item"><span class="setting-label">🎌 FC2 番号正则:</span><div class="form-content"><input type="text" id="fc2CodePattern" placeholder="^fc2[-_]?ppv|^fc2-" data-tip="命中该正则的番号走 FC2 站点；留空用默认"></div></div>
                            <div class="setting-item"><span class="setting-label">⏱ 连击识别窗口(ms):</span><div class="form-content"><input type="number" id="comboIntervalMs" min="100" max="5000" placeholder="500" data-tip="两次按键的最大间隔毫秒，默认 500"></div></div>
                        </div>
                        <div id="list-panel" class="content-panel" style="display: ${"list-panel" === defaultActivePanel ? "block" : "none"};"><!-- S3-MENU:list-panel -->
                            <div class="setting-item">
                                                    <span class="setting-label">
                                                         <span data-tip="使用瀑布流模式, 排序方式将调整为默认">❓ </span>瀑布流模式:
                                                    </span>
                                                    <div class="form-content" style="text-align: right;">
                                                        <input type="checkbox" id="autoPage" class="mini-switch">
                                                    </div>
                                                </div>
                            <div class="setting-item">
                                                    <span class="setting-label">
                                                         <span data-tip="瀑布流自动翻页的最大页数，1-60，默认 60。javdb 的 c11 月榜固定 30 页；超过上限时停止继续加载。">❓ </span>瀑布流最大页数:
                                                    </span>
                                                    <div class="form-content">
                                                        <input type="number" id="autoPageMaxPages" min="1" max="60" placeholder="60" style="width: 100%;">
                                                    </div>
                                                </div>
                            <div class="setting-item">
                                                    <span class="setting-label">启用悬浮大图:</span>
                                                    <div class="form-content" style="text-align: right;">
                                                        <input type="checkbox" id="hoverBigImg" class="mini-switch">
                                                    </div>
                                                </div>
                            <div class="jv-group-title">🔢 重排序与发行日期（重排序 / AVBase 查询）</div>
                            <div class="setting-item"><span class="setting-label">🔢 重排序抓取页数:</span><div class="form-content"><input type="number" id="resortMaxPages" min="2" max="20" style="width:80px" data-tip="javdb 排序B键合并后续页数（2-20），默认 9"></div></div>
                            <div class="setting-item"><span class="setting-label">🔢 重排序显示条数:</span><div class="form-content"><input type="number" id="resortDisplayCount" min="1" max="500" style="width:80px" data-tip="排序后保留前 N 条，默认 100"></div></div>
                            <div class="setting-item"><span class="setting-label">🔢 重排序起始页:</span><div class="form-content"><input type="number" id="resortStartPage" min="1" max="20" style="width:80px" data-tip="并发抓取起始页码，默认 2"></div></div>
                            <div class="setting-item"><span class="setting-label">🔢 重排序并发批大小:</span><div class="form-content"><input type="number" id="resortBatchSize" min="1" max="20" style="width:80px" data-tip="每批并发页数，默认 3"></div></div>
                            <div class="setting-item"><span class="setting-label">🔢 人数正则:</span><div class="form-content wide"><input type="text" id="resortPeoplePattern" placeholder="由\\s*(\\d+)\\s*人" style="width:100%" data-tip="从评分文本提取人数的正则（留空用默认）"></div></div>
                            <div class="setting-item"><span class="setting-label">🔢 页码参数名:</span><div class="form-content"><input type="text" id="resortPageParam" placeholder="page" style="width:100px" data-tip="URL 页码参数名，默认 page"></div></div>
                            <div class="setting-item"><span class="setting-label">📅 发行日期查询(AVBase):</span><div class="form-content"><input type="checkbox" id="enableReleaseDateQuery" class="mini-switch" data-tip="【查询总开关】Sukebei 列表按番号去 AVBase 查发行日期，默认关闭。打开后才会真的发起查询并在番号后加「📅 日期 (AVBase)」徽标；关掉则完全不出徽标、也不发请求。"></div></div>
                            <div class="setting-item"><span class="setting-label">💾 发行日期缓存:</span><div class="form-content"><input type="checkbox" id="enableReleaseCache" class="mini-switch" data-tip="【缓存开关】只决定查到的日期要不要存起来复用（默认开）：打开时同一番号只查一次，之后直接读本地缓存（键 jv_release_date_cache）；关掉则每次刷新都重新实时查 AVBase，比较费请求。它不影响「要不要查」，那只由上一个「发行日期查询」开关决定。"></div></div>
                        </div>
                        <div id="detail-panel" class="content-panel" style="display: ${"detail-panel" === defaultActivePanel ? "block" : "none"};"><!-- S3-MENU:detail-panel -->
                            <div class="setting-item">
                                                    <span class="setting-label">
                                                        <span data-tip="详情页是否展示女优年龄、三围等信息">❓ </span>加载女优信息:
                                                    </span>
                                                    <div class="form-content" style="text-align: right;">
                                                        <input type="checkbox" id="enableLoadActressInfo" class="mini-switch">
                                                    </div>
                                                </div>
                            <div class="setting-item">
                                                    <span class="setting-label">
                                                        <span data-tip="详情页第三方资源检测,如missAv,123AV">❓ </span>加载第三方视频资源:
                                                    </span>
                                                    <div class="form-content" style="text-align: right;">
                                                        <input type="checkbox" id="enableLoadOtherSite" class="mini-switch">
                                                    </div>
                                                </div>
                            <div class="setting-item">
                                                    <span class="setting-label">
                                                        <span data-tip="详情页图片区首列位置加载长缩略图">❓ </span>加载长缩略图:
                                                    </span>
                                                    <div class="form-content" style="text-align: right;">
                                                        <input type="checkbox" id="enableLoadScreenShot" class="mini-switch">
                                                    </div>
                                                </div>
                            <div class="setting-item">
                                                    <span class="setting-label">
                                                        <span data-tip="详情页解析更多更高画质的预览视频">❓ </span>更高画质预览视频:
                                                    </span>
                                                    <div class="form-content" style="text-align: right;">
                                                        <input type="checkbox" id="enableLoadPreviewVideo" class="mini-switch">
                                                    </div>
                                                </div>
                        </div>
                        <div id="appearance-panel" class="content-panel" style="display: ${"appearance-panel" === defaultActivePanel ? "block" : "none"};"><!-- S3-MENU:appearance-panel -->
                            <div class="jv-group-title">🎯 查重命中外观（EMBY / 115 共用）</div>
                            <div class="setting-item"><span class="setting-label">🎨 命中·标题链接色:</span><div class="form-content"><input type="color" id="jvLinkExistColor" data-tip="【命中·标题链接色】番号在 EMBY 库里已存在、命中本地番号清单、或 115 网盘匹配命中时，标题链接用这个颜色。默认 #2A7B5F（墨绿）。"></div></div>
                            <div class="setting-item"><span class="setting-label">🎨 命中·胶囊色:</span><div class="form-content"><input type="color" id="jvLinkEmbyColor" data-tip="EMBY 或 115 命中的番号链接胶囊/番号本体用色，默认 #15803D；命中后右侧会出现可点的播放图标（EMBY 为 svg.jv-svg，115 为 svg.jv-svg-115）"></div></div>
                            <div class="setting-item"><span class="setting-label">🎯 命中·卡片描边（EMBY / 115 共用）:</span><div class="form-content"><input type="checkbox" id="enableEmbyHighlight" class="mini-switch"></div></div>
                            <div class="setting-item"><span class="setting-label">🎯 命中·描边颜色与粗细:</span><div class="form-content wide"><div style="display:flex;align-items:center;gap:8px;padding:0;margin:0;"><input type="color" id="emphasisOutlineColor" data-tip="卡片描边颜色（不用再手写 CSS）" style="width:46px;min-width:46px;flex:0 0 46px;height:26px;padding:1px;margin:0;cursor:pointer;"><select id="emphasisOutlineWidth" data-tip="卡片描边粗细" style="width:auto;flex:1 1 auto;margin:0;"><option value="1px">1px 细</option><option value="2px">2px</option><option value="3px">3px</option><option value="4px">4px 标准</option><option value="6px">6px 粗</option><option value="8px">8px 很粗</option></select></div><input type="text" id="emphasisOutlineStyle" style="display:none;"></div></div>
                            <div class="setting-item"><span class="setting-label">🎯 反转高亮（EMBY / 115 共用）:</span><div class="form-content"><input type="checkbox" id="reverseEmphasis" class="mini-switch"></div></div>
                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>
                            <div class="jv-group-title">🖼 封面快捷按钮（缩略图 / 预览 / 鉴定 / 跳转 / 复制）</div>
                            <div class="setting-item" style="margin-top:10px">
                                                            <span class="setting-label">
                                                                🖼 封面快捷按钮（缩略图 / 预览 / 鉴定 / 跳转 / 复制）
                                                            </span>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label" style="display:flex; align-items:center; gap:5px">
                                                                ${coverButtonPlugin.screenSvg}长缩略图:
                                                            </span>
                                                            <div class="form-content">
                                                                <input type="checkbox" id="enableScreenSvg" class="mini-switch">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label" style="display:flex; align-items:center; gap:5px">
                                                                ${coverButtonPlugin.videoSvg}预览视频:
                                                            </span>
                                                            <div class="form-content">
                                                                <input type="checkbox" id="enableVideoSvg" class="mini-switch">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label" style="display:flex; align-items:center; gap:5px">
                                                                ${coverButtonPlugin.handleSvg}鉴定按钮:
                                                            </span>
                                                            <div class="form-content">
                                                                <input type="checkbox" id="enableHandleSvg" class="mini-switch">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label" style="display:flex; align-items:center; gap:5px">
                                                                ${coverButtonPlugin.siteSvg}第三方跳转:
                                                            </span>
                                                            <div class="form-content">
                                                                <input type="checkbox" id="enableSiteSvg" class="mini-switch">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label" style="display:flex; align-items:center; gap:5px">
                                                                ${coverButtonPlugin.copySvg}复制按钮:
                                                            </span>
                                                            <div class="form-content">
                                                                <input type="checkbox" id="enableCopySvg" class="mini-switch">
                                                            </div>
                                                        </div>
                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>
                            <div class="setting-item">
                                                            <span class="setting-label">预览视频默认画质:</span>
                                                            <div class="form-content">
                                                                <select id="videoQuality">
                                                                    ${videoQualityHtml}
                                                                </select>
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">评论区条数:</span>
                                                            <div class="form-content">
                                                                <select id="reviewCount">
                                                                    <option value="10">10条</option>
                                                                    <option value="20">20条</option>
                                                                    <option value="30">30条</option>
                                                                    <option value="40">40条</option>
                                                                    <option value="50">50条</option>
                                                                </select>
                                                            </div>
                                                        </div>
                            <div class="setting-item ${isJavDb ? "" : "do-hide"}">
                                                            <span class="setting-label">
                                                                高亮已收藏演员 <span data-tip="详情页, 对已收藏的演员进行边框高亮提醒">❓</span>
                                                            </span>
                                                            <div class="form-content">
                                                                <input type="checkbox" id="enableFavoriteActresses" class="mini-switch">
                                                            </div>
                                                        </div>
                            <div class="setting-item ${isJavDb ? "" : "do-hide"}">
                                                            <span id="highlightedTagLabel" class="setting-label">
                                                                分类标签|高亮演员-边框样式:
                                                            </span>
                                                            <div class="form-content" style="display: flex; align-items: center;">
                                                                <input type="number" id="highlightedTagNumber" min="0" max="20">
                                                                <input type="color" id="highlightedTagColor">
                                                            </div>
                                                        </div>
                            <div class="setting-item"><span class="setting-label">🧲 磁力链接颜色:</span><div class="form-content"><input type="color" id="jvMagnetColor" data-tip="评论/详情磁力与 ed2k 链接文字颜色，默认 #0369a1；留空则用默认"></div></div>
                            <div class="setting-item">
                                                    <span class="setting-label"><span data-tip="隐私遮罩：列表页封面与标题/演员名模糊（悬停单条还原），默认关；纯本地 CSS，零网络请求。">❓ </span>隐私遮罩（列表模糊）:</span>
                                                    <div class="form-content" style="text-align: right;">
                                                        <input type="checkbox" id="enablePrivacyMask" class="mini-switch">
                                                    </div>
                                                </div>
                            <div class="setting-item">
                                                    <span class="setting-label">
                                                        <span data-tip="列数6以上,建议开启竖图">❓ </span>竖图模式:
                                                    </span>
                                                    <div class="form-content" style="text-align: right;">
                                                        <input type="checkbox" id="enableVerticalModel" class="mini-switch">
                                                    </div>
                                                </div>
                            <div class="setting-item">
                                                    <span class="setting-label">页面列数: <span id="showContainerColumns"></span></span>
                                                    <div class="form-content">
                                                        <input type="range" id="containerColumns" min="2" max="12" step="1" style="padding:5px 0">
                                                    </div>
                                                </div>
                            <div class="setting-item">
                                                    <span class="setting-label">页面宽度: <span id="showContainerWidth"></span></span>
                                                    <div class="form-content">
                                                        <input type="range" id="containerWidth" min="0" max="30" step="1" style="padding:5px 0">
                                                    </div>
                                                </div>
                        </div>
                        <div id="task-panel" class="content-panel" style="display: ${"task-panel" === defaultActivePanel ? "block" : "none"};"><!-- S3-MENU:task-panel -->
                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>
                            <div class="jv-group-title">🕘 定时任务（黑名单 / 收藏演员 / 最新作品）</div>
                            <div id="setting-blacklist" style="border: 1px solid #ccc; padding: 10px; margin-bottom: 15px;">
                                                            <span style="font-size: 14px; font-weight: bold; padding:3px">自动检测屏蔽黑名单演员</span>
                                                            <div class="setting-item">
                                                                <span class="setting-label">
                                                                    黑名单任务开关: <span data-tip="变更后, 刷新页面生效">❓</span> 
                                                                </span>
                                                                <div class="form-content">
                                                                    <select id="enableCheckBlacklist">
                                                                        <option value="no">禁用</option>
                                                                        <option value="yes">开启</option>
                                                                    </select>
                                                                </div>
                                                            </div>
                                                            <div class="setting-item">
                                                                <span class="setting-label">黑名单任务间隔:</span>
                                                                <div class="form-content">
                                                                     <select id="checkBlacklist_intervalTime">
                                                                        <option value="2">每2小时</option>
                                                                        <option value="3">每3小时</option>
                                                                        <option value="6">每6小时</option>
                                                                        <option value="12">每12小时</option>
                                                                        <option value="24">每24小时</option>
                                                                    </select>
                                                                </div>
                                                            </div>
                                                            <div class="setting-item">
                                                                <span class="setting-label">黑名单检测规则:</span>
                                                                <div class="form-content">
                                                                     <select id="checkBlacklist_ruleTime">
                                                                        <option value="0">全部检测</option>
                                                                        <option value="8760">不检测停更1年以上</option>
                                                                        <option value="17520">不检测停更2年以上</option>
                                                                        <option value="26280">不检测停更3年以上</option>
                                                                    </select>
                                                                </div>
                                                            </div>
                                                        </div>
                            <div id="setting-checkFavoriteActress" style="border: 1px solid #ccc; padding: 10px; margin-bottom: 15px;" class="${isJavDb ? "" : "do-hide"}">
                                                            <span style="font-size: 14px; font-weight: bold; padding:3px">自动同步已收藏的演员</span>
                                                            <div class="setting-item">
                                                                <span class="setting-label">
                                                                    收藏演员任务开关: <span data-tip="变更后, 刷新页面生效">❓</span> 
                                                                </span>
                                                                <div class="form-content">
                                                                    <select id="enableCheckFavoriteActress">
                                                                        <option value="no">禁用</option>
                                                                        <option value="yes">开启</option>
                                                                    </select>
                                                                </div>
                                                            </div>
                                                            <div class="setting-item">
                                                                <span class="setting-label">收藏演员任务间隔:</span>
                                                                <div class="form-content">
                                                                     <select id="checkFavoriteActress_IntervalTime">
                                                                        <option value="12">每12小时</option>
                                                                        <option value="24">每24小时</option>
                                                                    </select>
                                                                </div>
                                                            </div>
                                                        </div>
                            <div id="setting-checkNewVideo" style="border: 1px solid #ccc; padding: 10px; margin-bottom: 15px;" class="${isJavDb ? "" : "do-hide"}">
                                                            <span style="font-size: 14px; font-weight: bold; padding:3px">自动检测已收藏演员的最新作品</span>
                                                            <div class="setting-item">
                                                                <span class="setting-label">
                                                                    最新作品任务开关: <span data-tip="变更后, 刷新页面生效">❓</span> 
                                                                </span>
                                                                <div class="form-content">
                                                                    <select id="enableCheckNewVideo">
                                                                        <option value="no">禁用</option>
                                                                        <option value="yes">开启</option>
                                                                    </select>
                                                                </div>
                                                            </div>
                                                            <div class="setting-item">
                                                                <span class="setting-label">最新作品任务间隔:</span>
                                                                <div class="form-content">
                                                                     <select id="checkNewVideo_intervalTime">
                                                                        <option value="2">每2小时</option>
                                                                        <option value="3">每3小时</option>
                                                                        <option value="6">每6小时</option>
                                                                        <option value="12">每12小时</option>
                                                                        <option value="24">每24小时</option>
                                                                    </select>
                                                                </div>
                                                            </div>
                                                            <div class="setting-item">
                                                                <span class="setting-label">最新作品检测规则:</span>
                                                                <div class="form-content">
                                                                     <select id="checkNewVideo_ruleTime">
                                                                        <option value="0">全部检测</option>
                                                                        <option value="8760">不检测停更1年以上</option>
                                                                        <option value="17520">不检测停更2年以上</option>
                                                                        <option value="26280">不检测停更3年以上</option>
                                                                    </select>
                                                                </div>
                                                            </div>
                                                        </div>
                        </div>
<div id="hotkey-panel" class="content-panel" style="display: ${"hotkey-panel" === defaultActivePanel ? "block" : "none"};">
                            <p style="color: #c62222; font-size: 14px;font-weight: bold;margin-bottom: 10px;">连击键保存后立即生效；单键（下方各输入框）保存后立即生效（无需刷新页面）</p>
                            <p style="color:#555;font-size:12px;margin:-4px 0 8px;">录入方式：单键可直接按 <b>Ctrl / Shift / Alt / Cmd + 任意键</b>（如 Ctrl+Shift+A），连击键依次敲两个字符（如 ss）。留空表示不启用该动作，所有键位都可自定义，表中只是出厂默认建议值。</p>
                <div class="jv-hotkey-map-box" style="margin:8px 0 12px;padding:8px;background:#fafafa;border:1px dashed #ddd;border-radius:4px;font-size:12px;"></div>
                            <div class="jv-group-title">🔢 番号六态标注（详情页按钮 / 列表页图片快捷键）</div>
                            <div style="border: 1px solid #ccc; padding: 10px; margin-bottom: 15px;">
                                <div class="setting-item">
                                    <span class="setting-label">🚫 屏蔽:</span>
                                    <div class="form-content">
                                        <input id="filterHotKey" placeholder="录入快捷键" data-default-hotkey="a" data-tip="【屏蔽快捷键】单键，选中番号链接后按它 = 屏蔽/恢复该番号。默认 a。">
                                    </div>
                                </div>
                                <div class="setting-item">
                                    <span class="setting-label">⭐ 收藏:</span>
                                    <div class="form-content">
                                        <input id="favoriteHotKey" placeholder="录入快捷键" data-default-hotkey="s">
                                    </div>
                                </div>
                                <div class="setting-item">
                                    <span class="setting-label">📥️ 已下载:</span>
                                    <div class="form-content">
                                        <input id="hasDownHotKey" placeholder="录入快捷键">
                                    </div>
                                </div>
                                <div class="setting-item">
                                    <span class="setting-label">🎬 已观看:</span>
                                    <div class="form-content">
                                        <input id="hasWatchHotKey" placeholder="录入快捷键"></div>
</div>
                                    <div class="setting-item">
                                        <span class="setting-label">🔎 暂无资源:</span>
                                        <div class="form-content">
                                            <input id="noResHotKey" placeholder="录入快捷键" data-tip="【暂无资源快捷键】单键，把番号标为「暂无资源」。默认 empty（未设置即不启用）。">
                                        </div>
                                    </div>
                                    <div class="setting-item">
                                        <span class="setting-label">⏳ 待下载:</span>
                                        <div class="form-content">
                                            <input id="waitDownHotKey" placeholder="录入快捷键" data-tip="【待下载快捷键】单键，把番号标为「待下载」。默认 empty（未设置即不启用）。">
                                        </div>
                                    </div>
                                <div class="jv-group-title">🎯 站点动作（详情页 / 列表页共用同一组键，悬停封面后按下）</div>
                             <div style="border: 1px solid #ccc; padding: 10px; margin-bottom: 15px;">
                                 <div style="color:#666;font-size:12px;margin-bottom:6px;">这几个键对应 JavDB 站点自己的「想看 / 刪除 / 存入清單 / 磁链」，<b>javdb / javbus / sukebei 三站都可用</b>（非 javdb 站的请求经 javdb.com 跳转，需在 javdb 保持登录）。<b>默认留空 = 不启用</b>，不与上面六态的 a/s/z 抢键。详情页作用于当前影片；列表页作用于鼠标悬停的那张封面。</div>
                                 <div class="setting-item">
                                     <span class="setting-label">👁 想看:</span>
                                     <div class="form-content">
                                         <input id="jvdbWantHotKey" placeholder="录入快捷键" data-tip="【想看】javdb 详情页 = 点站点原生「想看」表单按钮；列表页 = 对悬停封面那部影片发送请求。javbus / sukebei 上会先用番号在 javdb 查到对应条目再标记（首次慢、之后 12 小时内走本地缓存）。已标记时会在提示里告诉你先按删除键。">
                                     </div>
                                 </div>
                                 <div class="setting-item">
                                     <span class="setting-label">🗑 删除(想看标记):</span>
                                     <div class="form-content">
                                         <input id="jvdbDeleteHotKey" placeholder="录入快捷键" data-tip="【删除】取消该影片的「我想看」标记。javdb 详情页点站点原生删除链接（站点会自己弹「確定要刪除嗎?」二次确认，本脚本不自建、不绕过）；javbus / sukebei 上不代发删除请求，只打开对应的 javdb 详情页由你确认。">
                                     </div>
                                 </div>
                                 <div class="setting-item">
                                     <span class="setting-label">📋 存入清单(仅打开):</span>
                                     <div class="form-content">
                                         <input id="jvdbSaveListHotKey" placeholder="录入快捷键" data-tip="【存入清单】只负责打开清单弹层，勾哪个清单仍由你点。三站都可用（非 javdb 站经 javdb.com 取你的清单，需在 javdb 保持登录）。同一键再按一次 = 关闭弹层（Esc、点遮罩同样关闭）。">
                                     </div>
                                 </div>
                                 <div class="setting-item">
                                     <span class="setting-label">🧲 磁链搜索(详情页与列表页):</span>
                                     <div class="form-content">
                                         <input id="jvdbMagnetHotKey" placeholder="录入快捷键" data-tip="【磁链搜索】详情页与列表页都生效；详情页等价于点我们自己的「磁力搜索」按钮，列表页先悬停封面再按，用该卡番号开同一个弹层；javbus / sukebei 同理。弹窗点遮罩、按 Esc、或再按一次本键都能关闭。">
                                     </div>
                                 </div>
                             </div>
                                                          <div class="jv-group-title">🔗 连击键（依次按两键触发；留空即关闭该动作）</div>
                                <!-- V2 可自定义连击键 -->
<div class="setting-item jv-combo-item">
                                    <span class="setting-label">
                                        <span data-tip="连击两键,如 ss; 依次按键触发">❓ </span> 🔄 重扫/恢复DOM:
                                    </span>
                                    <div class="form-content">
                                        <input class="jv-combo-input" data-combo-key="comboRescanHotKey" data-default-combo="ss" placeholder="录入连击键,如 ss">
                                    </div>
                                </div>
<div class="setting-item jv-combo-item">
                                    <span class="setting-label">
                                        <span data-tip="连击两键,如 ss; 依次按键触发">❓ </span> 📋 复制番号:
                                    </span>
                                    <div class="form-content">
                                        <input class="jv-combo-input" data-combo-key="comboCopyCodeHotKey" data-default-combo="ww" placeholder="录入连击键,如 ss">
                                    </div>
                                </div>
<div class="setting-item jv-combo-item">
                                    <span class="setting-label">
                                        <span data-tip="连击两键,如 ee; 只渲染可点链接，点击番号才跳转">❓ </span> 🔗 渲染可点链接(点击才跳):
                                    </span>
                                    <div class="form-content">
                                        <input class="jv-combo-input" data-combo-key="comboRenderLinksHotKey" data-default-combo="ee" placeholder="录入连击键,如 ss">
                                    </div>
                                </div>
<div class="setting-item jv-combo-item">
                                    <span class="setting-label">
                                        <span data-tip="连击两键,如 oo; 直接打开番号主站">❓ </span> 🌐 直接打开主站:
                                    </span>
                                    <div class="form-content">
                                        <input class="jv-combo-input" data-combo-key="comboOpenSiteHotKey" data-default-combo="oo" placeholder="录入连击键,如 ss">
                                    </div>
                                </div>
<div class="setting-item jv-combo-item">
                                    <span class="setting-label">
                                        <span data-tip="连击两键,如 ss; 依次按键触发">❓ </span> 🧲 复制磁力:
                                    </span>
                                    <div class="form-content">
                                        <input class="jv-combo-input" data-combo-key="comboCopyMagnetHotKey" data-default-combo="aa" placeholder="录入连击键,如 ss">
                                    </div>
                                </div>
<div class="setting-item jv-combo-item">
                                    <span class="setting-label">
                                        <span data-tip="连击两键,如 ss; 依次按键触发">❓ </span> 🔗 复制Ed2k:
                                    </span>
                                    <div class="form-content">
                                        <input class="jv-combo-input" data-combo-key="comboCopyEd2kHotKey" data-default-combo="qq" placeholder="录入连击键,如 ss">
                                    </div>
                                </div>
                                
                                <div class="setting-item jv-combo-item">
                                <span class="setting-label">
                                <span data-tip="连击两键,如 zz; 依次按键触发；把选中行的番号+发行日期+磁链按三列复制，未勾选则复制全表（仅 Sukebei）">❓ </span> 📑 复制番号+日期+磁链(仅sukebei):
                                </span>
                                <div class="form-content">
                                <input class="jv-combo-input" data-combo-key="comboCopyTripleHotKey" data-default-combo="zz" placeholder="录入连击键,如 ss">
                                </div>
                                </div>
                                
                                <div class="setting-item jv-combo-item">
                                <span class="setting-label">
                                <span data-tip="连击两键,如 ll; 先把鼠标悬浮到封面(详情页直接按)，只清除该影片当前显示的那一个标识；关键词/规则/演员等派生屏蔽不在库内，无法取消">❓ </span> 🧹 取消当前标识(仅清当前态):
                                </span>
                                <div class="form-content">
                                <input class="jv-combo-input" data-combo-key="comboClearStatusHotKey" data-default-combo="ll" placeholder="录入连击键,如 ss">
                                </div>
                                </div>
                                
                                <div class="setting-item">
                                    <span class="setting-label">
                                        <span data-tip="列表页,鼠标放置图片上时可使用快捷键">❓ </span> 对视频列表页启用快捷键:
                                    </span>
                                    <div class="form-content">
                                        <input type="checkbox" id="enableImageHotKey" class="mini-switch">
                                    </div>
                                </div>
                            </div>
                            
                            <div class="jv-group-title">▶️ 视频与页面操作（快进 / 折叠章节 / 控制台）</div>
                            <div style="border: 1px solid #ccc; padding: 10px; margin-bottom: 15px;">
                                <div class="setting-item">
                                    <span class="setting-label">⏩ 快进:</span>
                                    <div class="form-content">
                                        <input id="speedVideoHotKey" placeholder="录入快捷键" data-default-hotkey="z" data-tip="【快进快捷键】单键，仅详情页/内嵌播放器生效，列表页封面按它无反应。默认 z。">
                                    </div>
                                </div>
                                
                                <div class="setting-item">
                                    <span class="setting-label">▲ 折叠:</span>
                                    <div class="form-content">
                                        <input id="foldCategoryHotKey" placeholder="录入快捷键">
                                    </div>
                                </div>
                                
                                <div class="setting-item">
                                    <span class="setting-label">💻 控制台:</span>
                                    <div class="form-content">
                                        <input id="clogHotKey" placeholder="录入快捷键">
                                    </div>
                                </div>
                            </div>


                            <div class="jv-group-title">👁 显示已鉴定内容（列表页按对应键切换显示/隐藏）</div>
                            <div style="border: 1px solid #ccc; padding: 10px; margin-bottom: 15px;">
                                <span style="font-size: 14px; font-weight: bold; padding:3px">显示已鉴定内容</span>
                                <div class="setting-item">
                                    <span class="setting-label">屏蔽单番号:</span>
                                    <div class="form-content">
                                        <input id="showFilterItemHotKey" placeholder="录入快捷键">
                                    </div>
                                </div>
                                <div class="setting-item">
                                    <span class="setting-label">屏蔽演员:</span>
                                    <div class="form-content">
                                        <input id="showFilterActorItemHotKey" placeholder="录入快捷键">
                                    </div>
                                </div>
                                <div class="setting-item">
                                    <span class="setting-label">屏蔽关键词:</span>
                                    <div class="form-content">
                                        <input id="showFilterKeywordItemHotKey" placeholder="录入快捷键">
                                    </div>
                                </div>
                                <div class="setting-item">
                                    <span class="setting-label">收藏:</span>
                                    <div class="form-content">
                                        <input id="showFavoriteItemHotKey" placeholder="录入快捷键">
                                    </div>
                                </div>
                                <div class="setting-item">
                                    <span class="setting-label">已下载:</span>
                                    <div class="form-content">
                                        <input id="showHasDownItemHotKey" placeholder="录入快捷键">
                                    </div>
                                </div>
                                <div class="setting-item">
                                    <span class="setting-label">已观看:</span>
                                    <div class="form-content">
                                        <input id="showHasWatchItemHotKey" placeholder="录入快捷键">
                                    </div>
                                </div>
                                <div class="setting-item">
                                    <span class="setting-label">暂无资源:</span>
                                    <div class="form-content">
                                        <input id="showNoResourceItemHotKey" placeholder="录入快捷键">
                                    </div>
                                </div>
                                <div class="setting-item">
                                    <span class="setting-label">待下载:</span>
                                    <div class="form-content">
                                        <input id="showWaitDownItemHotKey" placeholder="录入快捷键">
                                    </div>
                                </div>
                                <div class="setting-item">
                                    <span class="setting-label">显示所有:</span>
                                    <div class="form-content">
                                        <input id="showAllItemHotKey" placeholder="录入快捷键">
                                    </div>
                                </div>                                
                            </div>

                        </div>
                        <div id="net-panel" class="content-panel" style="display: ${"net-panel" === defaultActivePanel ? "block" : "none"};"><!-- S3-MENU:net-panel -->
                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>
                            <div class="jv-group-title">🌐 网络与日志（超时 / 重试 / 控制台）</div>
                            <div class="setting-item">
                                                            <span class="setting-label">请求超时时间(毫秒):</span>
                                                            <div class="form-content">
                                                                <input type="number" id="httpTimeout" min="1000" max="10000" style="width: 100%;">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">请求失败重试次数:</span>
                                                            <div class="form-content">
                                                                <input type="number" id="httpRetryCount" min="0" max="10" style="width: 100%;">
                                                            </div>
                                                        </div>
                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>
                            <div class="setting-item">
                                                            <span class="setting-label">
                                                                启用控制台日志:
                                                            </span>
                                                            <div class="form-content">
                                                                <select id="enableClog">
                                                                    <option value="no">禁用</option>
                                                                    <option value="yes">开启</option>
                                                                </select>
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">日志最大行数:</span>
                                                            <div class="form-content">
                                                                <input type="number" id="clogMsgCount" min="100" max="3000" style="width: 100%;">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">
                                                                记录调试日志
                                                                <span data-tip="开启后才会产生「调试」级日志（排查问题用）。默认关闭以节省日志配额；关闭后即使把日志面板过滤器切到「调试」也不会新增调试日志。">❓</span>
                                                            </span>
                                                            <div class="form-content">
                                                                <input type="checkbox" id="enableClogDebug" class="mini-switch">
                                                            </div>
                                                        </div>
                            <div class="jv-group-title">⏱ 全局请求参数（并发 / 间隔）</div>
                            <div class="setting-item">
                                                            <span class="setting-label">请求并发数量:</span>
                                                            <div class="form-content">
                                                                <input type="number" id="checkConcurrencyCount" min="2" max="5" style="width: 100%;">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">请求间隔时间(毫秒):</span>
                                                            <div class="form-content">
                                                                <input type="number" id="checkRequestSleep" min="0" max="3000" style="width: 100%;">
                                                            </div>
                                                        </div>
                        </div>
<div id="cache-panel" class="content-panel" style="display: ${"cache-panel" === defaultActivePanel ? "block" : "none"};">
                            <h1 style="text-align:center;font-size: 20px;font-weight: bold">以下操作, 不会对核心数据造成影响</h1>
                            <br/>               
                            <div class="jv-group-title">🧹 缓存清理（逐项点击清理，不影响番号库与设置）</div>
                            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin-top: 20px;">
                                ${buttonsHTML}
                            </div>    
                            <div id="cache-data-display" style="margin-top: 20px; display: none;">
                                <pre style="background: #f5f5f5; padding: 10px; border-radius: 5px; max-height: 400px; overflow: auto;"></pre>
                            </div>
                        </div>
                        <div id="backup-panel" class="content-panel" style="display: ${"backup-panel" === defaultActivePanel ? "block" : "none"};"><!-- S3-MENU:backup-panel -->
                            <div class="jv-group-title">💾 本地数据管理（导入 / 导出 / 查重 / EMBY / 重置）</div>
                            <div class="setting-item" style="align-items:flex-start">
                                                            <span class="setting-label" style="line-height:1.6; color:#8a6d3b">数据边界说明</span>
                                                            <div class="form-content wide jv-note" style="font-size:12px; line-height:1.65; color:#6b6b6b">
                                                                · 导出 / 云备份<strong>不包含全库同步回滚快照</strong>（它只保存在本机，用于一次全库同步后的一键回滚，直到下一次全库同步覆盖它）。<br>
                                                                · 跨站同步的删除依赖 30 天墓碑传递；<strong>离线超过 30 天的旧标签再上线，仍可能把已删除的旧记录带回列表</strong>——这是 30 天策略的已知边界。
                                                            </div>
                                                        </div>
                            <div class="setting-item jv-btn-block">
                                                            <span class="setting-label">数据管理</span>
                                                            <div class="jv-btn-row">
                                                                <a id="importBtn" class="menu-btn" style="background-color:#a83664"><span>导入数据</span></a>
                                                                <a id="exportBtn" class="menu-btn" style="background-color:#2e7d4f"><span>导出数据</span></a>
                                                                <a id="markDupHasDownBtn" class="menu-btn" style="background-color:#9a5b1e"><span>查重命中批量标为已下载</span></a>
                                                                <a id="fullSyncEmbyBtn" class="menu-btn" style="background-color:#8a6d3b"><span>全库同步 EMBY 入库状态</span></a>
                                                                <a id="resetXhrAuthBtn" class="menu-btn" style="background-color:#3f5fb5"><span>重置跨源授权</span></a>
                                                            </div>
                                                        </div>
                            <div class="jv-group-title">🩺 数据体检与统计（本地只读，零网络）</div>
                            <div class="setting-item jv-btn-block">
                                                            <span class="setting-label">体检 / 统计</span>
                                                            <div class="jv-btn-row">
                                                                <a id="jvHealthBtn" class="menu-btn" style="background-color:#4b6a88"><span>数据体检</span></a>
                                                                <a id="jvStatsBtn" class="menu-btn" style="background-color:#6a4b88"><span>统计看板</span></a>
                                                            </div>
                                                        </div>
                            <div class="setting-item" style="align-items:flex-start">
                                                            <span class="setting-label">体检结果</span>
                                                            <div class="form-content wide"><pre id="jvHealthOut" style="white-space:pre-wrap;font-size:12px;line-height:1.6;color:#555;margin:0;min-height:32px;text-align:left">尚未体检</pre></div>
                                                        </div>
                            <div class="setting-item" style="align-items:flex-start">
                                                            <span class="setting-label">统计结果</span>
                                                            <div class="form-content wide"><pre id="jvStatsOut" style="white-space:pre-wrap;font-size:12px;line-height:1.6;color:#555;margin:0;min-height:32px;text-align:left">尚未统计</pre></div>
                                                        </div>
                            <div class="jv-group-title">♻️ 恢复点与分范围恢复（恢复前自动另存一份）</div>
                            <div class="setting-item jv-btn-block">
                                                            <span class="setting-label">恢复点</span>
                                                            <div class="jv-btn-row">
                                                                <a id="jvRestorePointBtn" class="menu-btn" style="background-color:#26705a"><span>创建恢复点</span></a>
                                                                <a id="jvRestorePointDownloadBtn" class="menu-btn" style="background-color:#3a67a8"><span>下载恢复点</span></a>
                                                                <a id="jvRestoreScopeBtn" class="menu-btn" style="background-color:#96521a"><span>按范围恢复</span></a>
                                                            </div>
                                                        </div>
                            <!-- 293 2-1：恢复范围下拉独行；「按范围恢复」按钮已移至上一行 .jv-btn-row，与恢复点两按钮同排 -->
                            <div class="setting-item">
                                                            <span class="setting-label">恢复范围</span>
                                                            <div class="form-content wide">
                                                                <select id="jvRestoreScope">
                                                                    <option value="records">观影记录（car_list）</option>
                                                                    <option value="rules">筛选规则（关键词 / 番号规则）</option>
                                                                    <option value="blacklist">黑名单</option>
                                                                    <option value="actors">收藏演员与高亮</option>
                                                                    <option value="setting">系统配置（setting）</option>
                                                                </select>
                                                            </div>
                                                        </div>
                            <!-- V3.7.0-test.14 批9 9-B-5：云同步编排接线（默认关；自动最短 5 分钟；立即同步按钮 busy 即 disabled、链后 3 秒冷却）；293 2-2：三行标准结构（开关 / 按钮行 / 状态与流程说明） -->
                            <div class="setting-item">
                                                            <span class="setting-label">云同步</span>
                                                            <div class="form-content"><input type="checkbox" id="jvCloudSyncEnable" class="mini-switch" data-tip="启用云端副本同步（默认关；自动最短间隔 5 分钟）"></div>
                                                        </div>
                            <div class="setting-item jv-btn-block">
                                                            <span class="setting-label">云同步操作</span>
                                                            <div class="jv-btn-row">
                                                                <a id="jvCloudSyncNowBtn" class="menu-btn" style="background-color:#2d7d9a"><span>立即同步</span></a>
                                                            </div>
                                                        </div>
                            <div class="setting-item" style="align-items:flex-start">
                                                            <span class="setting-label">云同步状态</span>
                                                            <div class="form-content wide jv-note">
                                                                <div id="jvCloudSyncStatus" style="color:#6b6b6b">（未启用）</div>
                                                                <div style="margin-top:4px">每轮：列目录 → 拉取他人最新（≤8 份）→ 校验合并 → noSync 写回（不触发跨站 delta）→ 上传自己的并回读比对 → 清理自己的旧文件（≤2 个）。任一步失败即停手并按 1/2/4/8/30 分钟退避。</div>
                                                            </div>
                                                        </div>
                            <!-- V3.7.0-test.14 批9 9-C：云端快照分范围恢复（只读列出；records/actors 可恢复；rules/blacklist/setting 标灰只读「本版不上云端」） -->
                            <div class="setting-item" style="align-items:flex-start">
                                                            <span class="setting-label">云端快照恢复</span>
                                                            <div class="form-content wide jv-note" style="font-size:12px; line-height:1.75; color:#666">
                                                                <div id="jvCloudScopeList"></div>
                                                                <div style="margin-top:4px">本版上云范围：观影记录（仅 carNum + status/rating/remark）、收藏演员与高亮（favorite_actresses、highlighted_tags）。筛选规则 / 黑名单 / 系统配置本版不上云端，仅只读显示。</div>
                                                            </div>
                                                        </div>
                            <div class="setting-item" style="align-items:flex-start">
                                                            <span class="setting-label">恢复点说明</span>
                                                            <div class="form-content wide jv-note" style="font-size:12px; line-height:1.65; color:#6b6b6b">
                                                                · 恢复点放本页内存（脱敏后的全库副本），刷新即失效；不进导出、不写存储。<br>
                                                                · 按范围恢复走现有安全导入（白名单 + 字段校验 + 事务回滚），范围外的键保持不动；完成后需刷新页面。<br>
                                                                · 恢复前会自动把当前数据另存为本页恢复点，供撤销。
                                                            </div>
                                                        </div>
                            <div class="jv-group-title">☁️ WebDAV 备份（一份服务地址 + 定时自动备份）</div>
                            <div class="setting-item">
                                                            <span class="setting-label">WebDav备份</span>
                                                            <div>
                                                                <a id="webdavBackupListBtn" class="menu-btn" style="background-color:#3a67a8"><span>查看备份</span></a>
                                                                <a id="webdavBackupBtn" class="menu-btn" style="background-color:#2e7d32"><span>备份数据</span></a>
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">服务地址:</span>
                                                            <div class="form-content">
                                                                <input id="webDavUrl">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">用户名:</span>
                                                            <div class="form-content">
                                                                <input id="webDavUsername">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">密码:</span>
                                                            <div class="form-content">
                                                                <input id="webDavPassword" type="password">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">⏰ 启用定时自动备份:</span>
                                                            <div class="form-content">
                                                                <input type="checkbox" id="enableAutoBackup" class="mini-switch" data-tip="开启后按下面的间隔小时数，自动把数据备份到本页配置的这一份 WebDAV。自动备份文件名带 __autobak__ 前缀，与服务里手动「备份数据」产生的文件分开管理。">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">⏱ 自动备份间隔(小时):</span>
                                                            <div class="form-content">
                                                                <input id="autoBackupInterval" placeholder="默认 24" data-tip="两次自动备份之间隔多少小时。必须已填写上面的 WebDAV 服务地址/用户名/密码并保存，否则自动备份会静默跳过。">
                                                            </div>
                                                        </div>
                            <div class="setting-item">
                                                            <span class="setting-label">🗂 自动备份保留份数:</span>
                                                            <div class="form-content">
                                                                <input id="autoBackupKeep" placeholder="默认 3" data-tip="自动备份在云端只保留最近 N 份（默认 3），超出后自动删除最早的那几份。只删文件名带 __autobak__ 前缀的自动备份，绝不碰你手动「备份数据」生成的文件。">
                                                            </div>
                                                        </div>
                            <hr style="border: 0; height: 1px; margin:20px 0;background-image: linear-gradient(to right, rgba(0,0,0,0), rgba(159,137,137,0.75), rgba(0,0,0,0));"/>
                            <div class="jv-group-title">🧹 危险操作（不可撤销）</div>
                            <div class="setting-item">
                                                            <span class="setting-label">清空所有数据</span>
                                                            <div>
                                                                <a id="cleanJhsDataBtn" class="menu-btn" style="background-color:#d22020"><span>清空数据</span></a>
                                                            </div>
                                                        </div>
                        </div>
                        <div id="plugin-panel" class="content-panel" style="display: ${"plugin-panel" === defaultActivePanel ? "block" : "none"};"><!-- S3-MENU:plugin-panel -->
                            <div class="jv-group-title">🔌 插件级独立开关（A-15）</div>
                            <div class="setting-item">
                                                            <span class="setting-label">禁用插件</span>
                                                            <div class="form-content wide">
                                                                <input type="text" id="jvDisabledPlugins" placeholder="例如: TranslatePlugin, ScreenShotPlugin（逗号或空格分隔；留空=全部启用；刷新后生效）" style="width:100%">
                                                                <div id="jvPluginToggles" style="margin-top:6px;line-height:1.9">（打开设置时列出插件开关）</div>
                                                                <div class="jv-note" style="font-size:12px;color:#6b6b6b;margin-top:4px">勾选=启用、取消=禁用；点选只增删该项到上面的禁用名单（不清空手填的未知项）。保存设置后需刷新页面才生效，不做热卸载。</div>
                                                            </div>
                                                        </div>
                        </div>                        
