# @gitau/dnd

Headless drag and drop for React, in the shape of a Base UI component set. The
element you drag is the element in the list; there is no clone and no overlay
unless you build one.

```tsx
import { Dnd } from "@gitau/dnd";

<Dnd.Root onDragEnd={(event) => commit(event)}>
    <Dnd.SortableGroup accept="repo" axis="y" id="inbox">
        {({ insertionIndex }) => (
            <>
                {items.map((item, index) => (
                    <Fragment key={item.id}>
                        {insertionIndex === index ? <Gap /> : null}
                        <Dnd.Sortable id={item.id} index={index} data={item}>
                            <Row item={item} />
                        </Dnd.Sortable>
                    </Fragment>
                ))}
                {insertionIndex === items.length ? <Gap /> : null}
            </>
        )}
    </Dnd.SortableGroup>
</Dnd.Root>;
```

## Parts

- `Dnd.Root` creates the drag store, owns the pointer session, lifts the real
  element, and announces state changes. It accepts `onDragStart`, `onDragMove`,
  `onDragOver`, `onDragEnd`, `activationDistance`, `topLayer`, `autoScroll`,
  `axis`, `bounds`, and `disabled`.
- `Dnd.SortableGroup` registers a drop container. Its `id` is the group a drop
  reports. `accept` filters source `type` values. `axis` is `x`, `y`, or `grid`
  and selects the insertion strategy. Children can be a render function
  receiving `{ placeholderIndex, insertionIndex, index, isOver, isDragging,
  source, target }`. `placeholderIndex` is the slot to render a gap in; it keeps
  the source slot when the pointer leaves every group.
- `Dnd.Sortable` registers the item. It exposes `id`, `index`, `group` (defaults
  to the nearest group), `type`, `data`, `label`, `disabled`, `handle`, `axis`,
  `bounds`, and a `render` prop. It renders a real DOM element, so style it
  directly; it carries `data-dnd-id`, `data-dnd-group`, and `data-dnd-type`.

`onDragEnd` reports `{ source, target, canceled, modifiers }`. `target.index` is
the insertion index after removing the dragged item, which is what array
reordering expects. `target.insertionIndex` is the same index in the rendered
list, including the dragged item's slot, which is what a placeholder needs.

## Limiting movement

Axis and bounds apply to the lifted element. Set them on `Dnd.Sortable` to
constrain one item, or on `Dnd.Root` for everything.

```tsx
// Tabs: horizontal feedback, clamped inside the tab strip.
<Dnd.Sortable axis="x" bounds={tabStripRef} ... />

// Repos: free movement, clamped inside the dialog.
<Dnd.Root bounds={dialogRef} ... />

// One item inside a padded list.
<Dnd.Sortable axis="y" bounds="parent" ... />
```

`bounds` accepts:

- `"window"`
- `"parent"` (the dragged element's parent)
- `"group"` (the source group element)
- an `HTMLElement`
- a `RefObject<HTMLElement | null>`
- `() => DOMRect | null`

When the element is wider or taller than the bounds, that axis stays fixed.
Axis and bounds do not change drop target resolution; they keep the moving
element in place.

## Reads

```tsx
import { useDragState, useSortableGroup } from "@gitau/dnd";

const { status, source, target, modifiers } = useDragState();
const { placeholderIndex } = useSortableGroup("inbox");
```

`source.rect` is the element's rect at the start of the drag. `modifiers` tracks
Shift, Alt, Ctrl, and Meta for the whole operation, so copy-on-drag is plain
application logic:

```tsx
onDragEnd={({ source, target, modifiers }) => {
  if (!target) return;
  if (modifiers.shift) copy(source.id, target.group, target.index);
  else move(source.id, source.group, target.group, target.index);
}}
```

## Behavior

- Pointer capture, a configurable activation distance, Escape to cancel, and
  window blur cancel.
- Auto-scroll walks the scrollable ancestors of the element under the pointer.
- Registered sortables animate layout changes with FLIP, including when another
  item is lifted or a drop reflows a list.
- A `grid` group picks the nearest card center and inserts before or after it.
- Dropped items glide from the pointer to their final slot.
- Inputs, textareas, selects, contenteditable, and `[data-dnd-no-drag]` never
  start a drag. Put `data-dnd-no-drag` on action buttons inside a draggable row.

## Development

```bash
npm run typecheck -w @gitau/dnd
npm test -w @gitau/dnd
```
