"""Test the six workshop stages on a Vite preview or a published Pages URL."""
from pathlib import Path
import os
import shutil
import sys

from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/"
out = os.getenv("SCREENSHOT_DIR")
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which("chromium"), args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1366, "height": 900})
    page.set_default_timeout(20000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(str(r.status)+" "+r.url) if r.status >= 400 else None)
    css = page.locator

    def click(name):
        page.get_by_role("button", name=name, exact=True).click()

    def stage(i):
        css(".walkRoute a").nth(i-1).click()
        css(f".workshop.w{i-1}").wait_for()
        assert page.url.endswith(f"#/9.{i}")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert css(".walkCode a").count()>=2
        print(i, css("h1").inner_text(), flush=True)

    page.goto(base+"#/research", wait_until="networkidle", timeout=65000)
    css(".chapterLink").click()
    css(".armHost > *").wait_for()
    click("紫色块")
    click("π₀.₅")
    assert "[1, 10, 7]" in css(".walkSpec").inner_text()
    click("播放抓取")
    click("暂停")
    click("2D")
    css(".plot svg[role=img]").wait_for()
    page.get_by_label("控制帧",exact=True).press("End")
    assert "[44, 19, 24]" in css(".readout").inner_text()
    click("3D")
    css(".armHost > *").wait_for()
    stage(2)
    assert css(".walkBar .active").inner_text() == "π₀.₅"
    page.get_by_label("特征列",exact=True).press("End")
    assert "填充列" in css(".readout").inner_text()
    click("归一化")
    assert css('.plot rect').count()==72
    click("SmolVLA")
    stage(3)
    for width in [1366, 1024, 768, 390, 320]:
        page.set_viewport_size({"width":width,"height":900})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert css(".walkModel button").evaluate_all("buttons=>buttons.every(b=>b.clientWidth>=78 && b.scrollWidth<=b.clientWidth+1)")
        if out and width in (1366,390):
            page.screenshot(path=f"{out}/shape-{width}.png")
    page.set_viewport_size({"width":390,"height":900})
    page.get_by_label("批量 B",exact=True).press("End")
    assert "[8, 177, 960]" in css(".readout").inner_text()
    css(".walkModel button").nth(4).click()
    assert "[8, 50, 720]" in css(".readout").inner_text()
    stage(4)
    page.get_by_label("参数更新次数",exact=True).press("End")
    assert float(css(".readout b").inner_text()) < 1e-12
    stage(5)
    click("1 步")
    page.get_by_label("积分进度",exact=True).press("End")
    assert float(css(".readout b").inner_text()) == 0
    stage(6)
    css(".armHost > *").wait_for()
    page.get_by_label("控制帧",exact=True).press("End")
    assert "[44, 19, 24]" in css(".readout").inner_text()
    assert "抬升物体" in css(".walkLog").inner_text()
    css(".walkFiles summary").last.click()
    for filename in ("flow_workshop.py", "inspect_policy.py"):
        with page.expect_download() as pending:
            css(f'.walkFiles a[href="./{filename}"]').click()
        assert pending.value.path().read_bytes()==(Path("public")/filename).read_bytes()
    assert not errors,errors
    browser.close()
    print("Workshop checks passed")
