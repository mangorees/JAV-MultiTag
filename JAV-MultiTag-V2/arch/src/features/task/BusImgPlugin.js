class BusImgPlugin extends BasePlugin {
    getName() {
        return "BusImgPlugin";
    }
    handle() {}
    async getVisibleImageItems(itemSelector, imgSelector) {
        let itemList = [];
        const allItems = Array.from(document.querySelectorAll(itemSelector)).filter(item => !utils.isHidden(item));
        /* 先统一写回自然高度，再一次性读布局，避免每张卡片写/读交错造成强制重排。 */
        const candidates = [];
        for (const item of allItems) {
            const imgElement = item.querySelector(imgSelector);
            if (!(imgElement instanceof HTMLImageElement)) continue;
            const previous = imgElement.style.getPropertyValue("height");
            const priority = imgElement.style.getPropertyPriority("height");
            imgElement.style.removeProperty("height");
            candidates.push({ item, imgElement, previous, priority });
        }
        const measured = candidates.map(c => ({ c, height: c.imgElement.offsetHeight }));
        for (const {c, height} of measured) {
            if (c.previous) c.imgElement.style.setProperty("height", c.previous, c.priority);
            if (height > 0) itemList.push({ element: c.item, imgElement: c.imgElement, height: height });
        }
        return itemList;
    }
    async logImageHeightsByRow() {
        /* V2.9.10：先批量采集/复位，再集中测量，最后统一写目标高度。 */
        try { var _jvHf0 = jvProfArm(); } catch (e) { jvWarn("S5 catch@for:L28", e); }
        if (await storageManager.getSetting("enableVerticalModel", NO) === YES) return;
        const itemSelector = this.getSelector().itemSelector, containerColumns = await storageManager.getSetting("containerColumns", 5), itemList = await this.getVisibleImageItems(itemSelector, "img");
        if (!itemList.length) return;
        try { jvProfInc("heightFix.n", itemList.length); } catch (e) { jvWarn("S5 catch@for:L32", e); }
        /* 复位是写阶段，测量只在全部复位后进行，避免逐卡写→读强制布局。 */
        itemList.forEach(item => { if (item.imgElement) item.imgElement.style.removeProperty("height"); });
        const groupedItems = [];
        for (let i = 0; i < itemList.length; i++) {
            const rowIndex = Math.floor(i / containerColumns);
            (groupedItems[rowIndex] || (groupedItems[rowIndex] = [])).push(itemList[i]);
        }
        const measured = groupedItems.map(row => ({ row, heights: row.map(item => item.imgElement ? item.imgElement.getBoundingClientRect().height : 0) }));
        measured.forEach(group => {
            if (group.heights.length < 2) return;
            const minHeight = Math.min(...group.heights), maxHeight = Math.max(...group.heights);
            if (maxHeight - minHeight <= 50) return;
            group.row.forEach((item, i) => {
                if (item.imgElement && group.heights[i] !== minHeight) item.imgElement.style.setProperty("height", `${minHeight}px`, "important");
            });
        });
        try { var _jvHfMs = jvProfSpan(_jvHf0); jvProfAdd("heightFix.total", _jvHfMs); jvProfRec("图片高度整理", _jvHfMs, itemList.length + "张"); } catch (e) { jvWarn("S5 catch@for:L49", e); }
    }
}