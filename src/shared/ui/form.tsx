import { useEffect, useId, useRef } from 'react';
import type { ComponentProps, InputHTMLAttributes, ReactNode, Ref } from 'react';
import {
  Checkbox,
  CheckboxCheckedIcon,
  CheckboxIndicator,
  CheckboxInput,
  Combobox,
  ComboboxIcon,
  ComboboxInput,
  ComboboxListbox,
  ComboboxTrigger,
  ListboxOption,
  FileField,
  FileFieldInput,
  FileFieldTarget,
  FileFieldTrigger,
  Label,
  Radio,
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
  SegmentedControlItemInput,
  Select,
  SelectCombobox,
  SelectIcon,
  SelectListbox,
  SelectOption,
  SelectValue,
  Switch,
  SwitchIndicator,
  SwitchInput,
  Tabs as VTabs,
  TabsList,
  TabsPanel,
  TabsTab,
  TextArea,
  TextField,
  TextFieldInput,
  Token,
  TokenGroup,
  TokenList,
  TokenRemove,
  ToggleGroup,
  ToggleGroupToggle,
} from './vega';
import { CheckIcon, ChevronDownIcon, EyeIcon, EyeOffIcon } from '@vega-ui/icons';
import { Icon, Spinner } from './primitives';
import type { ControlSize } from './primitives';
import type { IconName } from './icons';
import {
  CalendarContent,
  CalendarDays,
  CalendarDaysScroller,
  CalendarHeader,
  CalendarHeading,
  CalendarMonthLabel,
  CalendarMonths,
  CalendarNextButton,
  CalendarPrevButton,
  CalendarViewButton,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarYearLabel,
  CalendarYears,
  CalendarYearsScroller,
  DateField,
  DateFieldCalendar,
  DateFieldInput,
  DateFieldTrigger,
  DayPickerCell,
  DayPickerScrollerContent,
  DayPickerScrollerLayout,
  MonthPickerCell,
  MonthPickerLayout,
  YearPickerCell,
  YearPickerScrollerContent,
  YearPickerScrollerLayout,
  MonthFieldCalendar,
  MonthFieldTrigger,
  Popover as VPopover,
  PopoverContent as VPopoverContent,
  PopoverTrigger as VPopoverTrigger,
  MonthField,
  MonthFieldInput,
  NumberField,
  NumberFieldInput,
  PasswordField,
  PasswordFieldHiddenIcon,
  PasswordFieldInput,
  PasswordFieldShownIcon,
  PasswordFieldToggle,
  PinField,
  PinFieldInput,
  PinFieldSlot,
  TimeField,
  TimeFieldColumn,
  TimeFieldInput,
  TimeFieldOption,
  TimeFieldTrigger,
  WheelPicker,
  WheelPickerFace,
} from '@vega-ui/react';
import { useTranslation } from 'react-i18next';

interface FieldBase {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  id?: string;
}

function Hint({ id, hint, error }: { id: string; hint?: ReactNode; error?: ReactNode }) {
  if (!hint && !error) {
    return null;
  }
  return (
    <span
      id={id}
      data-text-style="body-sm"
      className="cb-hint"
      data-error={error ? true : undefined}
    >
      {error ?? hint}
    </span>
  );
}

export function Field({
  label,
  hint,
  error,
  id,
  size = 'md',
  ...input
}: FieldBase & Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & { size?: ControlSize }) {
  const auto = useId();
  const fid = id ?? auto;
  const hid = `${fid}-h`;
  return (
    <div className="cb-field" data-invalid={error ? true : undefined}>
      {label && (
        <Label htmlFor={fid} size="sm">
          {label}
        </Label>
      )}
      <TextField size={size} className="cb-input">
        <TextFieldInput
          id={fid}
          aria-invalid={error ? true : undefined}
          aria-describedby={hint || error ? hid : undefined}
          {...input}
        />
      </TextField>
      <Hint id={hid} hint={hint} error={error} />
    </div>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  id,
  rows = 4,
  value,
  onChange,
  placeholder,
  maxLength,
}: FieldBase & {
  rows?: number;
  value?: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  maxLength?: number;
}) {
  const auto = useId();
  const fid = id ?? auto;
  const hid = `${fid}-h`;
  return (
    <div className="cb-field" data-invalid={error ? true : undefined}>
      {label && (
        <Label htmlFor={fid} size="sm">
          {label}
        </Label>
      )}
      <TextArea
        id={fid}
        size="md"
        className="cb-textarea"
        rows={rows}
        style={{ width: '100%' }}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        onChange={(e: { target: { value: string } }) => onChange?.(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? hid : undefined}
      />
      <Hint id={hid} hint={hint} error={error} />
    </div>
  );
}

export interface Option<V extends string = string> {
  value: V;
  label: string;
  count?: number;
}

export function SelectField<V extends string>({
  label,
  options,
  value,
  onChange,
  hint,
  ariaLabel,
  size = 'md',
}: {
  label?: ReactNode;
  options: Array<Option<V>>;
  value: V;
  onChange: (v: V) => void;
  hint?: ReactNode;
  ariaLabel?: string;
  size?: ControlSize;
}) {
  const id = useId();
  return (
    <div className="cb-field">
      {label && (
        <span id={`${id}-l`} data-text-style="label">
          {label}
        </span>
      )}
      <Select<V>
        size={size}
        value={value}
        onChangeValue={(v: V | null) => v != null && onChange(v)}
      >
        <SelectCombobox
          aria-labelledby={label ? `${id}-l` : undefined}
          aria-label={ariaLabel}
          aria-describedby={hint ? `${id}-h` : undefined}
        >
          <SelectValue />
          <SelectIcon>
            <ChevronDownIcon />
          </SelectIcon>
        </SelectCombobox>
        <SelectListbox>
          {options.map((o) => (
            <SelectOption key={o.value} value={o.value} label={o.label}>
              {o.label}
            </SelectOption>
          ))}
        </SelectListbox>
      </Select>
      {hint && (
        <span id={`${id}-h`} data-text-style="body-sm" className="cb-hint">
          {hint}
        </span>
      )}
    </div>
  );
}

export function ComboField({
  label,
  hint,
  error,
  value,
  onChange,
  options,
  multi,
  onPick,
  limit = 8,
  id,
  triggerLabel,
  ...input
}: FieldBase & {
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
  multi?: boolean;
  onPick?: (v: string) => void;
  limit?: number;
  id?: string;
  triggerLabel?: string;
} & Pick<
    InputHTMLAttributes<HTMLInputElement>,
    | 'placeholder'
    | 'autoFocus'
    | 'autoComplete'
    | 'aria-label'
    | 'onBlur'
    | 'onKeyDown'
    | 'name'
    | 'type'
  >) {
  const auto = useId();
  const fid = id ?? auto;
  const hid = `${fid}-h`;
  const { t } = useTranslation('common');
  const ref = useRef<HTMLInputElement>(null);
  const parts = multi ? value.split(',') : [value];
  const query = (parts.at(-1) ?? '').trim().toLowerCase();
  const taken = new Set(parts.slice(0, -1).map((x) => x.trim().toLowerCase()));
  const shown = [...new Set(options)]
    .filter((o) => {
      const l = o.toLowerCase();
      return l !== query && !taken.has(l) && (!query || l.includes(query));
    })
    .toSorted(
      (a, b) =>
        Number(b.toLowerCase().startsWith(query)) - Number(a.toLowerCase().startsWith(query)),
    )
    .slice(0, limit);
  const own = multi || Boolean(onPick);
  useEffect(() => {
    const el = ref.current;
    if (!el || !own) {
      return () => {};
    }
    const keep = (e: InputEvent) => {
      if (e.inputType === 'insertReplacementText') {
        e.preventDefault();
      }
    };
    el.addEventListener('beforeinput', keep);
    return () => el.removeEventListener('beforeinput', keep);
  }, [own]);
  const onChosen = (v: string | null) => {
    if (v == null) {
      return;
    }
    if (onPick) {
      onPick(v);
    } else if (multi) {
      onChange(
        [
          ...parts
            .slice(0, -1)
            .map((x) => x.trim())
            .filter(Boolean),
          v,
        ].join(', '),
      );
    }
  };
  return (
    <div className="cb-field" data-invalid={error ? true : undefined}>
      {label && (
        <Label htmlFor={fid} size="sm">
          {label}
        </Label>
      )}
      <Combobox<string> size="md" value={null} onChangeValue={onChosen}>
        <TextField size="md" className="cb-input">
          <ComboboxInput
            ref={ref}
            id={fid}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={hint || error ? hid : undefined}
            {...input}
          />
          {options.length > 0 && (
            <ComboboxTrigger
              square
              variant="neutral"
              appearance="transparent"
              size="sm"
              aria-label={triggerLabel ?? t('showOptions')}
            >
              <ComboboxIcon>
                <ChevronDownIcon />
              </ComboboxIcon>
            </ComboboxTrigger>
          )}
        </TextField>
        <ComboboxListbox>
          {shown.map((o) => (
            <ListboxOption key={o} value={o} label={o}>
              {o}
            </ListboxOption>
          ))}
        </ComboboxListbox>
      </Combobox>
      <Hint id={hid} hint={hint} error={error} />
    </div>
  );
}

export function SwitchRow({
  label,
  description,
  checked,
  onChange,
  disabled,
  left,
  aside,
}: {
  label: ReactNode;
  description?: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  left?: ReactNode;
  aside?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="cb-switch-row">
      {left}
      <span className="cb-switch-text">
        <span id={`${id}-l`} data-text-style={left ? 'label-lg' : 'body'}>
          {label}
        </span>
        {description && (
          <span id={`${id}-d`} data-text-style="body-sm" className="muted">
            {description}
          </span>
        )}
      </span>
      {aside}
      <Switch size="sm" className="cb-switch">
        <SwitchInput
          checked={checked}
          disabled={disabled}
          onChange={(e: { target: { checked: boolean } }) => onChange(e.target.checked)}
          aria-labelledby={`${id}-l`}
          aria-describedby={description ? `${id}-d` : undefined}
        />
        <SwitchIndicator className="cb-switch-thumb" />
      </Switch>
    </div>
  );
}

export function ChoiceTiles<V extends string>({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value?: V;
  onChange: (v: V) => void;
  items: Array<{ value: V; title: string; icon: IconName }>;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      value={value ?? null}
      onChangeValue={(v: string | null) => v && onChange(v as V)}
      className="cb-tiles"
    >
      {items.map((it) => (
        <ToggleGroupToggle key={it.value} value={it.value} className="cb-tiles-item">
          <Icon name={it.icon} size="lg" />
          <span data-text-style="label">{it.title}</span>
        </ToggleGroupToggle>
      ))}
    </ToggleGroup>
  );
}

export function Chips({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <ToggleGroup
      multiple
      aria-label={label}
      value={value}
      size="sm"
      onChangeValue={(v: string[]) => onChange(options.filter((o) => v.includes(o)))}
      className="cb-chips"
    >
      {options.map((o) => (
        <ToggleGroupToggle key={o} value={o} className="cb-chip">
          {o}
        </ToggleGroupToggle>
      ))}
    </ToggleGroup>
  );
}

export function Segmented<V extends string>({
  items,
  value,
  onChange,
  label,
  size = 'sm',
  name,
  stretch,
}: {
  items: Array<Option<V>>;
  value: V;
  onChange: (v: V) => void;
  label: string;
  size?: ControlSize;
  name?: string;
  stretch?: boolean;
}) {
  const auto = useId();
  return (
    <SegmentedControl
      name={name ?? auto}
      size={size}
      value={value}
      onChangeValue={(v: unknown) => onChange(v as V)}
      role="radiogroup"
      aria-label={label}
      className={stretch ? 'cb-seg cb-seg-stretch' : 'cb-seg'}
    >
      <SegmentedControlIndicator className="cb-seg-thumb" />
      {items.map((it) => (
        <SegmentedControlItem
          key={it.value}
          value={it.value}
          className="cb-seg-item"
          style={{ paddingInline: 12 }}
        >
          <SegmentedControlItemInput />
          {it.label}
          {it.count != null && <span className="cb-seg-count">{it.count}</span>}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

export function Tabs<V extends string>({
  value,
  onChange,
  children,
}: {
  value: V;
  onChange: (v: V) => void;
  children: ReactNode;
}) {
  return (
    <VTabs value={value} onChangeValue={(v) => onChange(v as V)} size="sm" className="cb-tabs">
      {children}
    </VTabs>
  );
}

export function TabList<V extends string>({
  items,
  label,
}: {
  items: Array<Option<V>>;
  label: string;
}) {
  return (
    <TabsList aria-label={label} className="cb-tab-list">
      {items.map((it) => (
        <TabsTab key={it.value} value={it.value}>
          {it.label}
        </TabsTab>
      ))}
    </TabsList>
  );
}

export function TabPanel({
  value,
  children,
  className,
}: {
  value: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <TabsPanel value={value} className={className}>
      {children}
    </TabsPanel>
  );
}

export function FileDrop({
  accept,
  title,
  hint,
  pickLabel,
  loading,
  onFile,
  onReject,
  inputRef,
}: {
  accept: string;
  title: ReactNode;
  hint?: ReactNode;
  pickLabel: ReactNode;
  loading?: boolean;
  onFile: (f: File) => void;
  onReject?: () => void;
  inputRef?: Ref<HTMLInputElement>;
}) {
  return (
    <FileField
      accept={accept}
      disabled={loading}
      onChangeFiles={(files) => {
        if (files[0]) {
          onFile(files[0]);
        }
      }}
    >
      <FileFieldTarget className="cb-drop" onRejectFiles={() => onReject?.()}>
        <span className="muted">
          <Icon name="upload" size="lg" />
        </span>
        <span data-text-style="label-lg">{title}</span>
        {hint && (
          <span data-text-style="body-sm" className="muted">
            {hint}
          </span>
        )}
        <FileFieldTrigger
          size="sm"
          variant="neutral"
          appearance="ghost"
          className="cb-btn"
          aria-busy={loading || undefined}
        >
          <FileFieldInput ref={inputRef} />
          {loading && <Spinner size={1} aria-hidden="true" />}
          {pickLabel}
        </FileFieldTrigger>
      </FileFieldTarget>
    </FileField>
  );
}

export function TagEditor({
  label,
  values,
  onRemove,
  removeLabel,
  size = 'md',
}: {
  label: string;
  values: string[];
  onRemove: (v: string) => void;
  removeLabel: (v: string) => string;
  size?: 'sm' | 'md';
}) {
  return (
    <TokenGroup size={size} aria-label={label} className="cb-tags">
      <TokenList>
        {values.map((v) => (
          <Token key={v} value={v}>
            {v}
            <TokenRemove aria-label={removeLabel(v)} onClick={() => onRemove(v)}>
              <Icon name="close" />
            </TokenRemove>
          </Token>
        ))}
      </TokenList>
    </TokenGroup>
  );
}

export function RadioInput(props: ComponentProps<typeof Radio>) {
  return <Radio size="md" {...props} />;
}

export interface RadioItem<V extends string = string> {
  value: V;
  title: ReactNode;
  text?: ReactNode;
  disabled?: boolean;
  aside?: ReactNode;
}

export function RadioRows<V extends string>({
  items,
  value,
  onChange,
  label,
  name,
}: {
  items: Array<RadioItem<V>>;
  value: V;
  onChange: (v: V) => void;
  label: string;
  name?: string;
}) {
  const auto = useId();
  return (
    <div role="radiogroup" aria-label={label} className="cb-radios">
      {items.map((it) => {
        const id = `${auto}-${it.value}`;
        return (
          <label
            key={it.value}
            htmlFor={id}
            className="cb-radio-row"
            data-disabled={it.disabled || undefined}
          >
            <Radio
              id={id}
              name={name ?? auto}
              size="md"
              checked={value === it.value}
              disabled={it.disabled}
              onChange={() => onChange(it.value)}
              aria-describedby={it.text ? `${id}-d` : undefined}
            />
            <span className="cb-radio-text">
              <span data-text-style="label-lg">{it.title}</span>
              {it.text && (
                <span id={`${id}-d`} data-text-style="body-sm" className="muted">
                  {it.text}
                </span>
              )}
            </span>
            {it.aside && <span>{it.aside}</span>}
          </label>
        );
      })}
    </div>
  );
}

export interface CheckItem<V extends string = string> {
  value: V;
  title: ReactNode;
  text?: ReactNode;
}

export function CheckRows<V extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: Array<CheckItem<V>>;
  value: V[];
  onChange: (v: V[]) => void;
  label: string;
}) {
  const auto = useId();
  return (
    <fieldset aria-label={label} className="cb-radios">
      {items.map((it) => {
        const on = value.includes(it.value);
        return (
          <Checkbox key={it.value} size="md" className="cb-radio-row">
            <CheckboxInput
              checked={on}
              onChange={() =>
                onChange(on ? value.filter((x) => x !== it.value) : [...value, it.value])
              }
              aria-describedby={it.text ? `${auto}-${it.value}` : undefined}
            />
            <CheckboxIndicator>
              <CheckboxCheckedIcon>
                <CheckIcon />
              </CheckboxCheckedIcon>
            </CheckboxIndicator>
            <span className="cb-radio-text">
              <span data-text-style="label-lg">{it.title}</span>
              {it.text && (
                <span id={`${auto}-${it.value}`} data-text-style="body-sm" className="muted">
                  {it.text}
                </span>
              )}
            </span>
          </Checkbox>
        );
      })}
    </fieldset>
  );
}

export function DateInput({
  label,
  value,
  onChange,
  hint,
  min,
  max,
}: {
  label: ReactNode;
  value: string;
  onChange: (v: string) => void;
  hint?: ReactNode;
  min?: string;
  max?: string;
}) {
  const id = useId();
  const { i18n, t } = useTranslation('common');
  const en = i18n.language === 'en';
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="cb-field">
      <Label htmlFor={id} size="sm">
        {label}
      </Label>
      <DateField
        size="md"
        locale={en ? 'en-GB' : 'ru-RU'}
        format="dd.MM.yyyy"
        value={value}
        onChangeValue={onChange}
        min={min}
        max={max}
        today={today}
      >
        <DateFieldInput
          id={id}
          placeholder={en ? 'dd.mm.yyyy' : 'дд.мм.гггг'}
          aria-describedby={hint ? `${id}-h` : undefined}
        />
        <VPopover placement="bottom-end">
          <VPopoverTrigger asChild>
            <DateFieldTrigger square aria-label={t('pickDate')}>
              <Icon name="calendar" />
            </DateFieldTrigger>
          </VPopoverTrigger>
          <VPopoverContent>
            <DateFieldCalendar aria-label={t('pickDate')}>
              <CalendarHeader>
                <CalendarPrevButton square aria-label={t('prevMonth')}>
                  <Icon name="chevLeft" />
                </CalendarPrevButton>
                <CalendarHeading>
                  <CalendarViewButton view="month">
                    <CalendarMonthLabel />
                  </CalendarViewButton>
                  <CalendarViewButton view="year">
                    <CalendarYearLabel />
                  </CalendarViewButton>
                </CalendarHeading>
                <CalendarNextButton square aria-label={t('nextMonth')}>
                  <Icon name="chev" />
                </CalendarNextButton>
              </CalendarHeader>
              <CalendarContent>
                <CalendarDays>
                  <CalendarWeekdays>
                    <CalendarWeekday />
                  </CalendarWeekdays>
                  <CalendarDaysScroller>
                    <DayPickerScrollerContent>
                      <DayPickerScrollerLayout>
                        <DayPickerCell />
                      </DayPickerScrollerLayout>
                    </DayPickerScrollerContent>
                  </CalendarDaysScroller>
                </CalendarDays>
                <CalendarMonths>
                  <MonthPickerLayout>
                    <MonthPickerCell />
                  </MonthPickerLayout>
                </CalendarMonths>
                <CalendarYears>
                  <CalendarYearsScroller>
                    <YearPickerScrollerContent>
                      <YearPickerScrollerLayout>
                        <YearPickerCell />
                      </YearPickerScrollerLayout>
                    </YearPickerScrollerContent>
                  </CalendarYearsScroller>
                </CalendarYears>
              </CalendarContent>
            </DateFieldCalendar>
          </VPopoverContent>
        </VPopover>
      </DateField>
      {hint && (
        <span id={`${id}-h`} data-text-style="body-sm" className="cb-hint">
          {hint}
        </span>
      )}
    </div>
  );
}

function FieldFrame({
  id,
  label,
  hint,
  error,
  children,
}: FieldBase & { id: string; children: ReactNode }) {
  return (
    <div className="cb-field" data-invalid={error ? true : undefined}>
      {label && (
        <Label htmlFor={id} size="sm">
          {label}
        </Label>
      )}
      {children}
      <Hint id={`${id}-h`} hint={hint} error={error} />
    </div>
  );
}

const described = (id: string, hint?: ReactNode, error?: ReactNode) => ({
  'aria-describedby': hint || error ? `${id}-h` : undefined,
  'aria-invalid': error ? true : undefined,
});

export function TimeInput({
  label,
  value,
  onChange,
  hint,
  error,
  min,
  max,
}: FieldBase & {
  value: string;
  onChange: (v: string) => void;
  min?: string;
  max?: string;
}) {
  const id = useId();
  const { t, i18n } = useTranslation('common');
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <TimeField
        size="md"
        className="cb-input"
        value={value}
        onChangeValue={onChange}
        min={min}
        max={max}
      >
        <TimeFieldInput
          id={id}
          placeholder={i18n.language === 'en' ? 'hh:mm' : 'чч:мм'}
          {...described(id, hint, error)}
        />
        <VPopover placement="bottom-end">
          <VPopoverTrigger asChild>
            <TimeFieldTrigger square aria-label={t('pickTime')}>
              <Icon name="clock" />
            </TimeFieldTrigger>
          </VPopoverTrigger>
          <VPopoverContent role="dialog" aria-label={t('pickTime')} className="cb-wheel-pop">
            <WheelPicker aria-label={t('pickTime')}>
              <TimeFieldColumn unit="hour" aria-label={t('hours')} autoFocus>
                <TimeFieldOption>
                  <WheelPickerFace />
                </TimeFieldOption>
              </TimeFieldColumn>
              <span aria-hidden="true" className="cb-wheel-sep">
                :
              </span>
              <TimeFieldColumn unit="minute" aria-label={t('minutes')}>
                <TimeFieldOption>
                  <WheelPickerFace />
                </TimeFieldOption>
              </TimeFieldColumn>
            </WheelPicker>
          </VPopoverContent>
        </VPopover>
      </TimeField>
    </FieldFrame>
  );
}

export function NumberInput({
  label,
  value,
  onChange,
  hint,
  error,
  min = 0,
  max,
}: FieldBase & {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
}) {
  const id = useId();
  const { i18n } = useTranslation('common');
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <NumberField
        size="md"
        className="cb-input"
        value={value}
        onChangeValue={onChange}
        min={min}
        max={max}
        maximumFractionDigits={0}
        groupSeparator={i18n.language === 'en' ? ',' : ' '}
        changeOnWheel={false}
      >
        <NumberFieldInput id={id} {...described(id, hint, error)} />
      </NumberField>
    </FieldFrame>
  );
}

export function PasswordInput({
  label,
  value,
  onChange,
  hint,
  error,
  autoComplete,
  placeholder,
}: FieldBase & {
  value: string;
  onChange: (v: string) => void;
  autoComplete: 'new-password' | 'current-password';
  placeholder?: string;
}) {
  const id = useId();
  const { t } = useTranslation('common');
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <PasswordField size="md" className="cb-input">
        <PasswordFieldInput
          id={id}
          value={value}
          onChange={(e: { target: { value: string } }) => onChange(e.target.value)}
          autoComplete={autoComplete}
          placeholder={placeholder}
          {...described(id, hint, error)}
        />
        <PasswordFieldToggle square aria-label={t('showPassword')}>
          <PasswordFieldShownIcon>
            <EyeIcon />
          </PasswordFieldShownIcon>
          <PasswordFieldHiddenIcon>
            <EyeOffIcon />
          </PasswordFieldHiddenIcon>
        </PasswordFieldToggle>
      </PasswordField>
    </FieldFrame>
  );
}

export function CodeInput({
  label,
  value,
  onChange,
  hint,
  error,
  length = 6,
}: FieldBase & {
  value: string;
  onChange: (v: string) => void;
  length?: number;
}) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <PinField
        size="md"
        className="cb-pin"
        maxLength={length}
        value={value}
        onChangeValue={onChange}
      >
        <PinFieldInput id={id} autoComplete="one-time-code" {...described(id, hint, error)} />
        {Array.from({ length }, (_, i) => (
          <PinFieldSlot key={i} index={i} />
        ))}
      </PinField>
    </FieldFrame>
  );
}

export function MonthYearInput({
  label,
  value,
  onChange,
  hint,
  error,
  min,
  max,
  disabled,
}: FieldBase & {
  value: string;
  onChange: (v: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const { i18n, t } = useTranslation('common');
  const en = i18n.language === 'en';
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <MonthField
        size="md"
        className="cb-input"
        locale={en ? 'en-GB' : 'ru-RU'}
        format="MM.yyyy"
        value={value}
        onChangeValue={onChange}
        min={min}
        max={max}
        disabled={disabled}
      >
        <MonthFieldInput
          id={id}
          placeholder={en ? 'mm.yyyy' : 'мм.гггг'}
          {...described(id, hint, error)}
        />
        <VPopover placement="bottom-end">
          <VPopoverTrigger asChild>
            <MonthFieldTrigger square aria-label={t('pickMonth')}>
              <Icon name="calendar" />
            </MonthFieldTrigger>
          </VPopoverTrigger>
          <VPopoverContent>
            <MonthFieldCalendar aria-label={t('pickMonth')}>
              <CalendarHeader>
                <CalendarPrevButton square aria-label={t('prevYear')}>
                  <Icon name="chevLeft" />
                </CalendarPrevButton>
                <CalendarHeading>
                  <CalendarViewButton view="year">
                    <CalendarYearLabel />
                  </CalendarViewButton>
                </CalendarHeading>
                <CalendarNextButton square aria-label={t('nextYear')}>
                  <Icon name="chev" />
                </CalendarNextButton>
              </CalendarHeader>
              <CalendarContent>
                <CalendarMonths>
                  <MonthPickerLayout>
                    <MonthPickerCell />
                  </MonthPickerLayout>
                </CalendarMonths>
                <CalendarYears>
                  <CalendarYearsScroller>
                    <YearPickerScrollerContent>
                      <YearPickerScrollerLayout>
                        <YearPickerCell />
                      </YearPickerScrollerLayout>
                    </YearPickerScrollerContent>
                  </CalendarYearsScroller>
                </CalendarYears>
              </CalendarContent>
            </MonthFieldCalendar>
          </VPopoverContent>
        </VPopover>
      </MonthField>
    </FieldFrame>
  );
}

export function MonthInput({
  label,
  value,
  onChange,
  hint,
  error,
  min,
  placeholder,
}: FieldBase & {
  value: string;
  onChange: (v: string) => void;
  min?: string;
  placeholder?: string;
}) {
  const id = useId();
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error}>
      <MonthField
        size="md"
        className="cb-input"
        format="MM/yy"
        value={value}
        onChangeValue={onChange}
        min={min}
      >
        <MonthFieldInput
          id={id}
          placeholder={placeholder}
          autoComplete="cc-exp"
          {...described(id, hint, error)}
        />
      </MonthField>
    </FieldFrame>
  );
}
