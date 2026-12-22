class SettingPlugin extends BasePlugin {
    constructor() {
        super(...arguments);
        __publicField(this, "folderName", "JHS-数据备份");
        __publicField(this, "cacheItems", [ {
            key: "jhs_dmm_video",
            text: "🎥 预览视频缓存",
            title: "预览视频缓存"
        }, {
            key: "jhs_other_site",
            text: "🌍 第三方站点缓存",
            title: "第三方站点资源检测结果, 如missav,123Av等"
        }, {
            key: "jhs_screenShot",
            text: "🖼️ 缩略图缓存",
            title: "缩略图缓存"
        }, {
            key: "jhs_translate",
            text: "🆎 标题翻译",
            title: "标题翻译"
        }, {
            key: "jhs_actress_info",
            text: "👩 演员信息",
            title: "演员的年龄三围等数据信息"
        } ]);
    }
    getName() {
        return "SettingPlugin";
    }
    async initCss() {
        const settingObj = await storageManager.getSetting();
        let containerWidth = (null == settingObj ? void 0 : settingObj.containerWidth) ?? "100", containerColumns = utils.isMobile() && window.innerWidth < 1e3 ? 1 : (null == settingObj ? void 0 : settingObj.containerColumns) ?? 5;
        this.applyImageMode().then();
        let containerWidthCss = `
            section .container{
                max-width: 1000px !important;
                min-width: ${containerWidth}%;
            }
            .movie-list, .movie-list.v{
                grid-template-columns: repeat(${containerColumns}, minmax(0, 1fr));
            }
        `;
        isJavBus && (containerWidthCss = `
                .container-fluid .row{
                    max-width: 1000px !important;
                    min-width: ${containerWidth}%;
                    margin: auto auto;
                }
                
                .container {
                    max-width: 1000px !important;
                    min-width: 80%;
                    margin: auto auto;
                }
                
                .masonry {
                    grid-template-columns: repeat(${containerColumns}, minmax(0, 1fr));
                }
            `);
        /* avbase 的列数/宽度走自己的网格（:has() 限定作品网格），这里读到设置后再覆写一次；
           启动早期已经用兜底值（最多 8 列 / 满宽）插过一次，同一个 <style id> 覆写即可。 */
        jvApplyAvbaseGrid(
            (settingObj && null != settingObj.containerColumns) ? settingObj.containerColumns : JV_AVB_MAX_COLS,
            containerWidth);
        /* 启动时按「竖图模式」开关决定是否给 <html> 挂 data-jv-avb-vertical（只在 avbase 生效） */
        jvSetAvbaseVertical(!!(settingObj && settingObj.enableVerticalModel === YES));
        return `
            <style>${containerWidthCss}.nav-btn::after{content:none !important;}#cache-data-display pre{font-family: Consolas,Monaco,'Andale Mono',monospace;white-space: pre-wrap;word-wrap: break-word;line-height: 1.5;color: #333;border: 1px solid #ddd;}.cache-item{transition: all 0.2s ease;}.cache-item:hover{box-shadow: 0 2px 8px rgba(0,0,0,0.1);transform: translateY(-2px);}.tooltip-icon{display: inline-block;width: 16px;height: 16px;line-height: 16px;text-align: center;border-radius: 50%;background-color: #ccc;color: white;font-size: 12px;margin-right: 5px;cursor: help;}.setting-item{display: flex;align-items: baseline;justify-content: space-between;margin-bottom: 3px;padding: 3px;/*border: 1px solid #ddd;border-radius: 5px;*/}.simple-setting .setting-item{align-items:center;}.setting-label{font-size: 14px;min-width: 160px;font-weight: bold;margin-right: 10px;}.form-content{max-width: 160px;min-width: 160px;box-sizing: border-box;}/* UI-01 修复：宽控件（EMBY 服务器地址/API 密钥/描边样式/人数正则）需要更宽的容器， 原先 160px 限宽 + 内联 260px 会造成横向溢出被裁切。单独放宽这类容器，其余控件保持 160px。 */ .form-content.wide{max-width: 300px;min-width: 300px;box-sizing: border-box;}.form-content *{width: 100%;padding: 5px;margin-right: 10px;text-align: left;box-sizing: border-box;}/* R7 补修（notes/022 P1-4）：开关类控件不吃 .form-content * 的 100% 宽与 5px 内边距， 统一按 .mini-switch 自身的 40x20 渲染，避免同一弹窗里各页开关尺寸不一致。 */ .form-content input.mini-switch{width: 40px;min-width: 40px;padding: 0;margin-right: 0;box-sizing: border-box;}/* 026 方案②：页内分组标题。domain-panel 原有 32 项混排（域名 8 + 跳转配色 8 + 重排序/发行日期 8 + 行为参数 5 + 本地番号 3）， 加分组标题让用户能看出每组在讲什么，不改变任何控件归属与键值。 */ .jv-group-title{margin: 14px 0 6px;padding: 4px 8px;background: #eef4fd;border-left: 3px solid #236ed0;border-radius: 3px;font-size: 13px;font-weight: 700;color: #1a4b8c;box-sizing: border-box;}.jv-group-title:first-child{margin-top: 0;}/* DISP-02：标题内番号链接 hover 反馈 */ .jv-title-link:hover{text-decoration: underline;}.keyword-label{display: inline-flex;align-items: center;padding: 4px 8px;border-radius: 4px;font-size: 14px;position: relative;margin-left: 8px;margin-bottom: 5px;}.keyword-remove{margin-left: 6px;cursor: pointer;font-size: 12px;line-height: 1;}.keyword-input{padding: 6px 12px;border: 1px solid #ccc;border-radius: 4px;font-size: 14px;float:right;}.add-tag-btn{padding: 6px 12px;background-color: #e2e8f0;color: #334155;border: none;border-radius: 4px;cursor: pointer;font-size: 14px;margin-left: 8px;float:right;}.add-tag-btn:hover{background-color: #cbd5e1;}.tag-box{margin-top:15px;}#saveBtn,#moreBtn,#helpBtn,#clean-all{padding: 8px 20px;background-color: #4CAF50;color: white;border: none;border-radius: 4px;cursor: pointer;font-size: 16px;margin-top: 10px;}#saveBtn:hover{background-color: #45a049;}#moreBtn{background-color: #5cb85c;color: white;}#moreBtn:hover{background-color: #4cae4c;}#helpBtn{background-color: #e67e22;color: white;}#helpBtn:hover{background-color: #d35400;}.simple-setting,.mini-simple-setting{display: none;background: rgba(255,255,255,1);position: absolute;top: ${isJavDb ? "35px" : "25px"};right: ${isJavDb ? "-300%" : "0"};z-index: 1000;border: 1px solid #ddd;border-radius: 4px;box-shadow: 0 2px 10px rgba(0,0,0,0.1);padding: 0;margin-top: 5px;/* 稍微拉开一点距离 */ color: #333;/* t45（285 §4 最小修法）：老站浮层原先无任何宽高上限、内容超出视口即被裁掉（用户报「显示不全 / 右侧出滚动条」）。只加内部滚动，不改触发方式与定位。 */ max-height: min(70vh, 560px); overflow-y: auto; overflow-x: auto; box-sizing: border-box;}.mini-switch{appearance: none;-webkit-appearance: none;width: 40px;height: 20px;background: #e0e0e0;border-radius: 20px;position: relative;cursor: pointer;outline: none;/*transition: all 0.2s ease;*/}.mini-switch:checked{background: #4CAF50;}.mini-switch::before{content: "";position: absolute;width: 16px;height: 16px;border-radius: 50%;background: white;top: 2px;left: 2px;box-shadow: 0 1px 3px rgba(0,0,0,0.2);/*transition: all 0.2s ease;*/}.mini-switch:checked::before{left: calc(100% - 18px);}.side-menu-item{padding: 12px 12px;cursor: pointer;color: #333;border-left: 3px solid transparent;transition: all 0.2s;display: flex;gap: 5px;}.side-menu-item .icon{height: 24px;width: 24px;}.side-menu-item:hover{background-color: #e9e9e9;}.side-menu-item.active{background-color: #e0e0e0;border-left: 3px solid #5d87c2;font-weight: bold;}.content-panel{display: none;margin-top:20px;padding: 0 10px 10px 0;height: 100%;overflow-x: hidden;overflow-y: auto;}.content-panel.active{display: block;}input[type="checkbox"]:disabled{opacity: 0.6;cursor: default !important;}
/* === V2.7.2 UI-02 修复（用户 m01923 缺陷1）：设置面板内容显示不全 / 控件横向溢出面板 ===
   老病根（与 UI-01 同源，只在 .form-content.wide 上打过一次补丁，没治本）：
   ① .setting-item 是 flex + justify-content:space-between，子项 .setting-label min-width:160px
      与 .form-content 160px（wide 300px）都是**硬 min-width**，两者相加 320~460px 起步，
      面板窄于该宽度时必然横向溢出；
   ② 外层容器原本是 overflow:hidden → 溢出的部分直接被**裁掉**，用户看到的就是"显示不全"、
      "部分设置界面超出面板"；
   ③ 面板宽度由 getResponsiveArea() 决定：>=1200px 宽屏取 55%、768~1199 取 70%、<768 取 95%，
      再减去左侧 140px 侧边栏，窄屏下可用宽度远小于 460px。
   对策（只加样式、不动任何控件结构与键值）：
   A. 外层容器已改为可滚动（overflow-y:auto + min-height:0），overflow:hidden 的裁切不再发生；
   B. 放开硬 min-width：label 可收缩、form-content 用 max-width:100% 自适应；
   C. .setting-item 允许换行，窄屏（<=900px）直接竖排：label 一行、控件下一行占满；
   D. .form-content.wide 不再固定 300px，改为 max-width:100%；
   E. content-panel 取消 height:100%，避免与外层滚动容器形成双滚动条。 */
.content-panel{height:auto !important;}
.content-panel .setting-item{flex-wrap:wrap;row-gap:12px;}
.content-panel .setting-label{min-width:0;flex:1 1 auto;max-width:100%;}
.content-panel .form-content{min-width:0;max-width:100%;flex:0 1 auto;}
.content-panel .form-content.wide{min-width:0;max-width:100%;}
/* 308 P3：桌面档（>1100px）设置项行列宽下限 180px / 上限 280px，跨行对齐；不设 min-height。 */
@media (min-width:1101px){
    .content-panel .setting-label{flex:0 1 auto;max-width:280px;}
    .content-panel .form-content{flex:0 0 180px;max-width:280px;}
    .content-panel .form-content.wide{flex:0 0 280px;max-width:280px;}
}