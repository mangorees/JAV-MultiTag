/* ==== arch/src/core/ports.js —— S4/S6 端口层（只搬不改行为）：入口在装配插件管理器/传输实例后显式注入（jvPorts.bindPluginManager / jvPorts.bindGmHttp）；
   原先散落在入口/特性里的全局读取（经 window 共享对象）改为向端口取值。端口未注入时返回 null（与原 undefined 同为假值，守卫语义不变）。
   约束：UI 层不得引用本模块；本模块不读 window / unsafeWindow；只暴露取值方法，不新增行为。
   S4 U-2：新增 bindUnsafeWindow / unsafeWindow —— 页面对话对象由入口在脚本头部一次性注入，
   入口内所有裸 unsafeWindow 读取改走 jvPorts.unsafeWindow()（未注入/不可用时返回 null，等价于原守卫的假值分支）。 ==== */
const jvPorts = (() => {
    let _pluginManager = null;
    let _gmHttp = null;
    let _unsafeWindow = null;
    return {
        bindPluginManager(instance) { _pluginManager = instance; },
        pluginManager() { return _pluginManager; },
        bindGmHttp(instance) { _gmHttp = instance; },
        gmHttp() { return _gmHttp; },
        bindUnsafeWindow(instance) { _unsafeWindow = instance; },
        unsafeWindow() { return _unsafeWindow; }
    };
})();
