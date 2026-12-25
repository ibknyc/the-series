"""The camera test page with a made-up camera (it can't say how an iPhone behaves): two clips, the results, and a
refused camera.   python3 tools/test/film.py"""
import asyncio
from lib import URL
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"])
        pg = await (await b.new_context(viewport={"width": 393, "height": 734}, permissions=["camera"], service_workers="block")).new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL+"/film.html"); await pg.click("#fGo"); await pg.wait_for_timeout(1500); await pg.click("#fStart")
        await pg.wait_for_selector("#fDone:not([hidden])", timeout=60000)
        await pg.evaluate("(()=>{navigator.share=async o=>{window.S=o.text}})()"); await pg.click("#fShare"); print(await pg.evaluate("window.S"), errs); await b.close()
        b = await p.chromium.launch(); pg = await b.new_page(); await pg.goto(URL+"/film.html"); await pg.click("#fGo"); await pg.wait_for_timeout(800); print("no camera:", await pg.inner_text("#fNote")); await b.close()
asyncio.run(main())
