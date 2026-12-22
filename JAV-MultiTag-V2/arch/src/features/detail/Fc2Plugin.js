class Fc2Plugin extends BasePlugin {
    getName() {
        return "Fc2Plugin";
    }
    handle() {}
    async openFc2Page(movieId, carNum2, url) {
        const otherSitePlugin = jvPorts.pluginManager().getBean("OtherSitePlugin");
        await otherSitePlugin.getJavDbUrl();
        window.open(url);
    }
}