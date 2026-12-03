/** Exercise ordinary option selection in both browser selects and desktop menus. */
export async function selectControl(page,label,option){
 const control=page.getByRole('combobox',{name:label,exact:true});
 if(await control.evaluate(e=>e.tagName==='SELECT'))return control.selectOption({label:option});
 await control.click();await page.getByRole('listbox',{name:label,exact:true}).getByRole('option',{name:option,exact:true}).click();
}
