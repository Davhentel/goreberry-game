"""GA-02: actual final summary in a fresh profile and competing queued loot transactions."""
import os
from playwright.sync_api import expect, sync_playwright


def check(browser, url):
    page = browser.new_page(viewport={"width": 667, "height": 375}, has_touch=True)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(url)
    try:
        page.evaluate("""async () => {
          const base = location.pathname.replace(/\\/?$/, '/');
          const { update, addItem, MAX_CURRENCY } = await import(base + 'src/store/gameStore.ts');
          const { itemData } = await import(base + 'src/catalog.ts');
          await update(s => {
            for (const item of itemData.filter(i => i.rarity===4)) {
              addItem(s,item.id); s.quantities[item.id]=999;
            }
            s.gold=MAX_CURRENCY-35; s.gems=MAX_CURRENCY-1; s.shards=MAX_CURRENCY-4;
            s.unlocked=500; s.level=500; s.settings.music=0; s.settings.sound=0;
          });
        }""")
        page.locator("nav button").nth(7).tap()
        page.get_by_role("switch", name="Halhatatlanság").tap()
        page.get_by_role("switch", name="Együtéses ölés").tap()
        page.get_by_text("10×", exact=True).tap()
        page.evaluate("Math.random = () => 0")
        page.locator("input[type=number]").fill("500")
        page.get_by_text("Ugrás", exact=True).tap()
        summary = page.locator(".run-summary")
        expect(summary).to_be_visible(timeout=30000)
        expect(summary.get_by_text("Tárgykészlet megtelt – átváltva", exact=False)).to_be_visible()
        assert "VÉR-KASZA" not in summary.inner_text(), summary.inner_text()
        expect(summary.locator(".run-summary-loot")).to_contain_text("35 Aranyfog")
        expect(summary.locator(".run-summary-loot")).to_contain_text("1 Vérgyémánt")
        expect(summary.locator(".run-summary-loot")).to_contain_text("4 Lélekszilánk")
        s = page.evaluate("JSON.parse(localStorage.verbogyo)")
        assert s["gold"] == s["gems"] == s["shards"] == 1_000_000_000
        page.get_by_role("button", name="Főmenü").tap()
        # Full currency balances: no fabricated conversion reward or capped item.
        page.locator("nav button").nth(7).tap()
        page.locator("input[type=number]").fill("500")
        page.get_by_text("Ugrás", exact=True).tap()
        expect(summary).to_be_visible(timeout=30000)
        expect(summary.get_by_text("Tárgy- és valutaplafon", exact=False)).to_be_visible()
        expect(summary.locator(".run-summary-loot")).to_contain_text("0 Aranyfog")
        expect(summary.locator(".run-summary-loot")).to_contain_text("0 Vérgyémánt")
        expect(summary.locator(".run-summary-loot")).to_contain_text("0 Lélekszilánk")
        assert "VÉR-KASZA" not in summary.inner_text()
        page.get_by_role("button", name="Főmenü").tap()

        # Two kills enqueue before the exclusive lock resolves. Selection must use the
        # latest locked quantities, so only the first can get the last item.
        result = page.evaluate("""async () => {
          const base = location.pathname.replace(/\\/?$/, '/');
          const store = await import(base + 'src/store/gameStore.ts');
          const { itemData } = await import(base + 'src/catalog.ts');
          const { Room } = await import(base + 'src/engine/Room.ts');
          const { SkillSystem } = await import(base + 'src/engine/SkillSystem.ts');
          const id = itemData.find(i=>i.name==='VÉR-KASZA').id;
          await store.update(s=>{s.quantities[id]=998;s.gold=0;s.shards=0;s.gems=0;});
          const canvas=document.createElement('canvas');
          canvas.style.cssText='width:667px;height:375px';
          document.body.appendChild(canvas);
          let final;
          const room=new Room(canvas,()=>({god:false,kill:false,speed:1}),()=>{},s=>{final=s},
            new SkillSystem(Math.random,store.getState().profile),{profileId:store.getState().profile,mode:'campaign',level:500,trial:{day:1,world:0,mutator:0}});
          room.loop.stop();
          const foe=room.foes[0];
          room.awardKill(foe);
          room.awardKill(foe);
          await room.finish(true);
          const state=store.getState();
          const result = { count:state.quantities[id], drops:room.drops, replacements:room.stats.convertedDrops,
            gold:room.stats.rewardGold, gems:room.stats.gems, shards:room.stats.shards, final,
            savedGold:state.gold, savedGems:state.gems, savedShards:state.shards };
          room.destroy();canvas.remove();
          return result;
        }""")
        assert result == {
            "count": 999, "drops": ["VÉR-KASZA"], "replacements": 1,
            "gold": 60, "gems": 1, "shards": 17, "final": "won",
            "savedGold": 60, "savedGems": 1, "savedShards": 17,
        }, result
        assert not errors, errors
        print("GA-02: nincs fantomzsákmány, plafonközeli és teli valuta-jelentés, két sorban álló zsákmány hiteles.")
    finally:
        page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            check(browser, os.getenv("URL", "http://127.0.0.1:4173/goreberry-game/"))
        finally:
            browser.close()
