import { readThrough } from "./read-through";

/** Items-list context menu → "AI Features" submenu → "AI read-through". */
export function registerItemMenu(pluginID: string): void {
  if (!Zotero.MenuManager?.registerMenu) return;
  Zotero.MenuManager.registerMenu({
    menuID: "zoterobse-item-menu",
    pluginID,
    target: "main/library/item",
    menus: [
      {
        menuType: "submenu",
        l10nID: "zoterobse-ai-menu",
        menus: [
          {
            menuType: "menuitem",
            l10nID: "zoterobse-read-through",
            onShowing: (_event: Event, context: any) => {
              const items = selectedItems(context);
              context.setVisible(items.some((i: any) => i.isRegularItem() || i.isPDFAttachment?.()));
            },
            onCommand: (_event: Event, context: any) => {
              for (const item of selectedItems(context)) {
                if (item.isRegularItem() || item.isPDFAttachment?.()) readThrough(item);
              }
            },
          },
        ],
      },
    ],
  });
}

function selectedItems(context: any): any[] {
  return context?.items ?? Zotero.getActiveZoteroPane()?.getSelectedItems() ?? [];
}
