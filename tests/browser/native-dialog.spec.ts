import {test,expect} from '@playwright/test';

test('native framed dialog keeps the select in its top layer and restores focus',async({page})=>{
 await page.goto('/tests/fixtures/review.html?native-dialog');
 const trigger=page.getByRole('button',{name:'Dialog',exact:true});
 await trigger.click();
 const dialog=page.locator('dialog:modal');
 await expect(dialog).toBeVisible();
 await expect(dialog).toHaveAccessibleName('Restore project');
 await expect(dialog).toHaveCSS('width','480px');
 await expect(dialog.getByRole('button',{name:'Close dialog'})).toBeFocused();
 const select=dialog.getByRole('combobox',{name:'Dialog theme'});
 await select.click();
 await expect(dialog.getByRole('listbox')).toBeVisible();
 await dialog.getByRole('option',{name:'Theatre'}).click();
 await expect(select).toHaveText('Theatre');
 await page.keyboard.press('Escape');
 await expect(dialog).toHaveCount(0);
 await expect(trigger).toBeFocused();
 await trigger.click();
 await page.mouse.click(10,10);
 await expect(dialog).toHaveCount(0);
 await expect(trigger).toBeFocused();
});

test('native persistent dialog closes only through its actions',async({page})=>{
 await page.goto('/tests/fixtures/review.html?native-dialog&persistent-dialog');
 const trigger=page.getByRole('button',{name:'Dialog',exact:true});
 await trigger.click();
 const dialog=page.locator('dialog:modal');
 await page.keyboard.press('Escape');
 await page.mouse.click(10,10);
 await expect(dialog).toBeVisible();
 await dialog.getByRole('button',{name:'Continue'}).click();
 await expect(dialog).toHaveCount(0);
 await expect(trigger).toBeFocused();
});

test('Tab and Shift+Tab stay inside a native dialog embedded in a host',async({page})=>{
 await page.goto('/tests/fixtures/review.html');
 await page.setContent('<button>Host before</button><iframe title="Generator" src="/tests/fixtures/review.html?native-dialog" width="1000" height="700"></iframe><button>Host after</button>');
 const embedded=page.frameLocator('iframe');
 const trigger=embedded.getByRole('button',{name:'Dialog',exact:true});
 await trigger.press('Enter');
 const dialog=embedded.locator('dialog:modal');
 const first=dialog.getByRole('button',{name:'Close dialog'}),last=dialog.getByRole('button',{name:'Continue'});
 await expect(first).toBeFocused();
 await page.keyboard.press('Shift+Tab');
 await expect(last).toBeFocused();
 await page.keyboard.press('Tab');
 await expect(first).toBeFocused();
 await page.keyboard.press('Escape');
 await expect(dialog).toHaveCount(0);
 await expect(trigger).toBeFocused();
});

test('a scrollable text body stays in the native dialog tab order',async({page},testInfo)=>{
 await page.goto('/tests/fixtures/review.html');
 await page.setContent('<button>Host before</button><iframe title="Generator" src="/tests/fixtures/review.html?native-dialog&long-dialog" width="1000" height="420"></iframe><button>Host after</button>');
 const embedded=page.frameLocator('iframe');
 const trigger=embedded.getByRole('button',{name:'Dialog',exact:true});
 await trigger.press('Enter');
 const dialog=embedded.locator('dialog:modal');
 const first=dialog.getByRole('button',{name:'Close dialog'}),body=dialog.locator('.au-dialog-body');
 const restart=dialog.getByRole('button',{name:'Restart guide'}),last=dialog.getByRole('button',{name:'Continue'});
 await expect(first).toBeFocused();
 expect(await body.evaluate(element=>element.scrollHeight>element.clientHeight)).toBe(true);
 await page.keyboard.press('Tab');
 await expect(body).toBeFocused();
 await page.keyboard.press('PageDown');
 await expect.poll(()=>body.evaluate(element=>element.scrollTop)).toBeGreaterThan(0);
 for(const target of [restart,last,first]){
  await page.keyboard.press('Tab');
  await expect(target).toBeFocused();
  if(target===restart)await page.screenshot({path:testInfo.outputPath('dialog-footer-focus.png')});
 }
 for(const target of [last,restart,body,first]){
  await page.keyboard.press('Shift+Tab');
  await expect(target).toBeFocused();
 }
 await page.keyboard.press('Escape');
 await expect(dialog).toHaveCount(0);
 await expect(trigger).toBeFocused();
 await page.locator('iframe').evaluate(element=>element.setAttribute('height','1800'));
 await trigger.press('Enter');
 await expect(first).toBeFocused();
 expect(await body.evaluate(element=>element.scrollHeight===element.clientHeight)).toBe(true);
 await page.keyboard.press('Tab');
 await expect(restart).toBeFocused();
 await page.keyboard.press('Tab');
 await expect(last).toBeFocused();
 await page.keyboard.press('Enter');
 await expect(dialog).toHaveCount(0);
 await expect(trigger).toBeFocused();
});

test('the reference dialog uses the native shell tokens only when opted in',async({page})=>{
 const trigger=page.getByRole('button',{name:'Dialog',exact:true});
 const dialog=page.locator('dialog:modal');
 const body=dialog.locator('.au-dialog-body');
 await page.goto('/tests/fixtures/review.html?native-dialog');
 await trigger.click();
 await expect(body).toHaveCSS('padding','16px 24px');
 await expect(dialog).toHaveCSS('box-shadow','rgba(11, 11, 13, 0.18) 0px 12px 40px 0px');
 await page.goto('/tests/fixtures/review.html?native-dialog&reference-dialog');
 await trigger.click();
 await expect(dialog).toHaveCSS('width','480px');
 await expect(body).toHaveCSS('padding','12px 24px');
 await expect(dialog).toHaveCSS('box-shadow','rgba(11, 11, 13, 0.06) 0px 40px 80px 0px, rgba(11, 11, 13, 0.06) 0px 2px 8px 0px');
 await expect(dialog.locator('.au-dialog-card')).toHaveCSS('box-shadow','none');
 await page.keyboard.press('Escape');
 await expect(dialog).toHaveCount(0);
 await expect(trigger).toBeFocused();
});
