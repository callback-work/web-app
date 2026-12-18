/**
 * VegaUI with Callback defaults: the same wrappers as the Callback design system bundle.
 * An explicit prop always wins over the default.
 */
import { createElement, type ComponentProps, type ComponentType } from 'react';
import * as V from '@vega-ui/react';

function withDefaults<C extends ComponentType<any>>(Comp: C, defaults: Partial<ComponentProps<C>>) {
  const Wrapped = (props: ComponentProps<C>) => {
    const p: Record<string, unknown> = { ...props };
    for (const k in defaults) if (p[k] == null) p[k] = (defaults as Record<string, unknown>)[k];
    return createElement(Comp, p as ComponentProps<C>);
  };
  Wrapped.displayName = (Comp as { displayName?: string }).displayName ?? Comp.name;
  return Wrapped;
}

export const Button = withDefaults(V.Button, { variant: 'secondary', size: 'sm' });
export const Badge = withDefaults(V.Badge, { appearance: 'ghost' });
export const Avatar = withDefaults(V.Avatar, { variant: 'secondary' });
/** Actions of our own shape: nav items, tabs, rows. Focus, hover and press are the library's, the class sets the shape and colours through --button-* vars. */
export const ButtonBase = withDefaults(V.ButtonBase, { variant: 'neutral', appearance: 'transparent' });
export const Progress = withDefaults(V.Progress, { variant: 'secondary' });
export const Switch = withDefaults(V.Switch, { variant: 'secondary', size: 'md' });
export const Spinner = withDefaults(V.Spinner, { variant: 'secondary' });
export const Radio = withDefaults(V.Radio, { variant: 'secondary' });
export const Checkbox = withDefaults(V.Checkbox, { variant: 'secondary' });

export const SegmentedControl = withDefaults(V.SegmentedControl, { variant: 'secondary' });

export {
  Heading, Text, Combobox, ComboboxInput, ComboboxListbox, ComboboxTrigger, ComboboxIcon, ListboxGroup, ListboxOption, FileField, FileFieldInput, FileFieldTarget, FileFieldTrigger, Accordion, AccordionItem, AccordionHeader, AccordionTrigger, AccordionIcon, AccordionContent, TokenGroup, TokenList, Token, TokenRemove, Tabs, TabsList, TabsTab, TabsPanel, Card, Alert, AlertContent, Skeleton, Meter, MeterTrack, MeterStack, MeterStackSegment, Kbd, Separator, TextField, TextArea, SelectCombobox, AvatarFallback, ProgressTrack, SwitchIndicator, SwitchInput, TextFieldInput, Select, SelectIcon, SelectListbox, SelectOption, SelectValue,
  SegmentedControlIndicator, SegmentedControlItem, SegmentedControlItemInput, Label, HelperText, ToggleGroup, ToggleGroupToggle,
  Dialog, DialogClose, DialogContent, Sheet, SheetContent, SheetHandle, SheetClose,
  Popover, PopoverTrigger, PopoverContent, PopoverClose, Menu, MenuTrigger, MenuContent, MenuItem,
  ToastRegion, Toast, ToastClose, createToastQueue, useToastContext, CheckboxInput, CheckboxIndicator, CheckboxCheckedIcon,
  Tooltip, TooltipTrigger, TooltipContent, VisuallyHidden, PinField, PinFieldInput, PinFieldSlot, Icon, Link as TextLink,
  Table, TableHead, TableBody, TableRow, TableHeading, TableData, TableCaption,
} from '@vega-ui/react';
export type { IconProps } from '@vega-ui/react';
