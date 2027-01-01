"""Playwright smoke tests. Pass a local preview URL or the deployed site as argv[1]."""
import os
import shutil
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3000/'
out = os.getenv('SCREENSHOT_DIR')
if out:
    Path(out).mkdir(parents=True, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which('chromium'),
                                args=['--enable-unsafe-swiftshader'])
    page = browser.new_page()
    page.set_default_timeout(10000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append(str(r.status) + ' ' + r.url) if r.status >= 400 else None)
    page.goto(base, wait_until='networkidle',timeout=60000)
    button = lambda name: page.get_by_role('button', name=name,exact=True)
    css = page.locator
    assert css('.scene img').evaluate('el=>el.naturalWidth') > 0
    button('播放').click()
    page.wait_for_timeout(250)
    button('暂停').click()
    assert float(css('.time span').inner_text()) > .35
    button('重置演示').click()
    assert css('.time span').inner_text() == '0.00'
    button('全屏查看').click()
    page.keyboard.press('Escape')
    assert css('.flow.full').count() == 0
    button('记笔记').click()
    css('textarea').fill('流匹配测试')
    button('关闭').click()
    button('收藏本课').click()
    css('.answer').nth(1).click()
    css('.complete').click()
    page.reload(wait_until='networkidle')
    assert css('.answer.correct').count() == 1 and css('.finished').count() == 1
    button('笔记已存').click()
    assert css('textarea').input_value() == '流匹配测试'
    button('关闭').click()
    button('我的收藏').click()
    assert css('.result').count() == 1
    button('关闭').click()
    button('公式手册').click()
    assert css('.results .mathblock').count() >= 18
    button('关闭').click()
    page.keyboard.press('Control+k')
    css('.query input').fill('SmolVLA')
    page.keyboard.press('Enter')
    assert 'SmolVLA' in css('h1').inner_text()
    button('交互实验室').click()
    assert css('.result').count() == 28
    css('.result').first.click()
    button('取消收藏').click()
    css('.complete').click()
    assert css('input[type=range]').count()
    button('研究导读').click()
    assert css('.publication').count() == 43
    button('项目与代码').click()
    page.get_by_label('检索研究资料').fill('TorchCFM')
    assert css('.publication').count() == 1
    css('.publication button').click()
    assert page.url.endswith('#/7.3')
    page.go_back()
    css('.gateway').first.click()
    assert page.url.endswith('#/7.1')
    for width in [1440,390]:
        page.set_viewport_size({'width':width,'height':900})
        page.goto(base+'#/1.1')
        css('.flow').wait_for()
        page.evaluate('window.scrollTo(0,0)')
        for i in range(28):
            if i:
                css('.readout').wait_for()
            if i==1:
                css('.armHost > *').wait_for()
            print(width,i,css('h1').inner_text(),flush=True)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            if out:
                page.wait_for_timeout(100)
                page.screenshot(path=f'{out}/{width}-{i}.png')
            if i==1:
                box=css('.armHost').bounding_box()
                page.mouse.move(box['x']+100,box['y']+100)
                page.mouse.down()
                page.mouse.move(box['x']+180,box['y']+130,steps=3)
                page.mouse.up()
            if i==18:
                css('.years button').first.click()
                assert '2018' in css('.readout').inner_text()
                css('.years button').last.click()
                assert '2026' in css('.readout').inner_text()
            if i==20:
                savings = css('.readout').inner_text()
                button('配对 B').click()
                assert css('.readout').inner_text() != savings
            if i==23:
                button('固定平台').click()
                css('.numbers summary').click()
                page.get_by_label('逐次请求延迟').fill('10, 50, 20, 30, 100,')
                assert 'P95 100 ms' in css('.numbers div').inner_text()
            if i==24:
                with page.expect_download() as pending:
                    css('a[download]').click()
                assert 'def make_sampler(' in pending.value.path().read_text()
            if i==26:
                button('指数引导').click()
                assert '3 步 / 0 步' in css('.readout').inner_text()
            if i==27:
                button('冻结骨干').click()
                assert '不更新' in css('.readout').inner_text()
            for item in css('input[type=range]').all():
                item.press('End')
            if i==16:
                with page.expect_download() as pending:
                    css('a[download]').click()
                assert 'def train(' in pending.value.path().read_text()
                for _ in range(6):
                    button('训练 50 轮').click()
                assert '0.30' in css('.readout b').inner_text()
            if i==9:
                button('抓青色方块').click()
                assert '青色' in css('.readout').inner_text()
            if i:
                button('重置实验').click()
            css('footer .primary').click()
        assert '28 / 28' in css('dialog h3').first.inner_text()
        button('关闭').click()
        if width==390:
            button('切换课程目录').click()
            css('.lesson').first.click()
    assert not errors, errors
    browser.close()
    print('Browser checks passed')
