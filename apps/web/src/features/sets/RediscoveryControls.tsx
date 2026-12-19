import { useId, useState } from "react";
import { rediscovery } from "@mixpilot/shared";

// Opt-in Rediscovery preference (MP-FE-017). Off by default; the parent only renders it when the API advertises `rediscovery`.
export function RediscoveryControls({ value, onChange, disabled }: {
  value: rediscovery.Preference;
  onChange: (next: rediscovery.Preference) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const errors = rediscovery.validate(value);
  // The disclosure belongs to the user: an error opens it, but fixing the error never closes it again while they type.
  const [open, setOpen] = useState(false);
  const helpId = `${id}-help`;
  const categoryError = `${id}-categories`;
  const forgottenError = `${id}-forgotten`;
  const recentError = `${id}-recent`;
  const toggle = (category: rediscovery.Category) => onChange({ ...value,
    categories: value.categories.includes(category) ? value.categories.filter((item) => item !== category) : [...value.categories, category] });
  return <section className="rediscovery-controls" aria-label="Rediscovery">
    <label className="rediscovery-switch">
      <input type="checkbox" checked={value.enabled} disabled={disabled} aria-describedby={helpId}
        onChange={(event) => onChange({ ...value, enabled: event.target.checked })} />
      <span>{rediscovery.text.title}</span>
    </label>
    <p id={helpId} className="muted caption">{rediscovery.text.help}</p>
    {value.enabled && <>
      <div className="rediscovery-groups">
        <fieldset aria-describedby={errors.categories ? categoryError : undefined}>
          <legend>Which tracks</legend>
          {rediscovery.categoryOptions.map((option) => <label key={option.value} className="rediscovery-option">
            <input type="checkbox" checked={value.categories.includes(option.value)} disabled={disabled}
              onChange={() => toggle(option.value)} /> {option.label}
          </label>)}
          {errors.categories && <p role="alert" id={categoryError} className="rediscovery-error">{errors.categories}</p>}
        </fieldset>
        <fieldset>
          <legend>Saved sets used</legend>
          {rediscovery.scopeOptions.map((option) => <label key={option.value} className="rediscovery-option">
            <input type="radio" name={`${id}-scope`} checked={value.scope === option.value} disabled={disabled}
              onChange={() => onChange({ ...value, scope: option.value })} /> {option.label}
          </label>)}
        </fieldset>
      </div>
      <details className="rediscovery-thresholds" open={open || Boolean(errors.forgottenDays || errors.recentImportDays)}
        onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary>
          Adjust thresholds · not used recently after {value.forgottenDays} days · recently imported within {value.recentImportDays} days
        </summary>
        <label>
          Not used recently after (days, 7 to 730)
          <input inputMode="numeric" value={value.forgottenDays} disabled={disabled}
            onChange={(event) => onChange({ ...value, forgottenDays: event.target.value })}
            aria-invalid={errors.forgottenDays ? true : undefined} aria-describedby={errors.forgottenDays ? forgottenError : undefined} />
        </label>
        {errors.forgottenDays && <p role="alert" id={forgottenError} className="rediscovery-error">{errors.forgottenDays}</p>}
        <label>
          Recently imported within (days, 1 to 365)
          <input inputMode="numeric" value={value.recentImportDays} disabled={disabled}
            onChange={(event) => onChange({ ...value, recentImportDays: event.target.value })}
            aria-invalid={errors.recentImportDays ? true : undefined} aria-describedby={errors.recentImportDays ? recentError : undefined} />
        </label>
        {errors.recentImportDays && <p role="alert" id={recentError} className="rediscovery-error">{errors.recentImportDays}</p>}
      </details>
      <p className="muted caption">{rediscovery.text.performance}</p>
    </>}
  </section>;
}
