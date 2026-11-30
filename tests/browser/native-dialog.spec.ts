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
