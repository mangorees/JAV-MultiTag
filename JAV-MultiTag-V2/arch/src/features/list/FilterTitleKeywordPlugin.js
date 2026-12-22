class FilterTitleKeywordPlugin extends BasePlugin {
    getName() {
        return "FilterTitleKeywordPlugin";
    }
    async handle() {
        if (!isDetailPage && !isFc2Page) return;
        if (await storageManager.getSetting("enableTitleSelectFilter", YES) !== YES) return;
        let targetSelector;
        isJavDb ? targetSelector = ".title strong, .current-title" : isJavBus ? (targetSelector = "h3") : (targetSelector = isNewSite && activeAdapter && activeAdapter.detailBtnAnchor ? activeAdapter.detailBtnAnchor : "h1, h2");
        utils.rightClick(document.body, targetSelector, (event => {
            const selectedText = window.getSelection().toString();
            if (selectedText) {
                event.preventDefault();
                let tempEvent = {
                    clientX: event.clientX,
                    clientY: event.clientY + 80
                };
                utils.q(tempEvent, `是否屏蔽标题关键词 ${selectedText}?`, (async () => {
                    await storageManager.saveTitleFilterKeyword(selectedText);
                    window.refresh();
                    utils.closePage();
                }));
            }
        }));
    }
}