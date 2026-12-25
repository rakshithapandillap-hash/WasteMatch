export function AccountFields({ fields, values, onChange, requireAll = true }) {
  return fields.map((field) => {
    const {
      name,
      label,
      options,
      categories,
      multiline,
      optional,
      min,
      max,
      autocomplete,
      ...input
    } = field;
    const value = values[name] ?? (categories ? [] : '');
    if (categories) {
      return (
        <fieldset key={name} className="wm-account-choices">
          <legend>{label}</legend>
          {categories.map((category) => (
            <label key={category}>
              <input
                name={name}
                type="checkbox"
                checked={value.includes(category)}
                onChange={(event) =>
                  onChange(
                    name,
                    event.target.checked
                      ? [...value, category]
                      : value.filter((item) => item !== category),
                  )
                }
              />
              {category}
            </label>
          ))}
        </fieldset>
      );
    }
    const common = {
      name,
      value,
      required: requireAll && !optional,
      onChange: (event) => onChange(name, event.target.value),
    };
    return (
      <label key={name} className="wm-account-field">
        {label}
        {options ? (
          <select {...common}>
            <option value="">Choose an option</option>
            {options.map(([key, text]) => (
              <option key={key} value={key}>
                {text}
              </option>
            ))}
          </select>
        ) : multiline ? (
          <textarea {...common} maxLength={max} />
        ) : (
          <input
            {...common}
            {...input}
            minLength={min}
            maxLength={max}
            autoComplete={autocomplete}
          />
        )}
      </label>
    );
  });
}

export function AccountDetails({ fields, values }) {
  return (
    <dl className="wm-account-details">
      {fields.map(({ name, label, options }) => {
        const value = values[name];
        const formatted = Array.isArray(value)
          ? value.join(', ')
          : options?.find(([key]) => key === value)?.[1] || value;
        return (
          <div key={name}>
            <dt>{label}</dt>
            <dd>{formatted || '—'}</dd>
          </div>
        );
      })}
    </dl>
  );
}
