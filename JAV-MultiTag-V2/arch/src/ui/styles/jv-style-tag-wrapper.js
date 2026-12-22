/* t4 批2-A U-4 模块化 CSS-07；基线 entry.js:6722；<style> 包裹判别与拼接独立构造器 */
function jvStyleTagWrap(css) {
    const tag = "<style>";
    return -1 === css.indexOf(tag) && (css = tag + css + "</style>"), css;
}
