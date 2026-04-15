/**
 * Formbox renderer theme — Tailwind-based styling for FHIR SDC questionnaire forms.
 */
import type { Theme } from "@formbox/theme";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";

// ─── Input base classes ───────────────────────────────────────────────
const inputClass =
	"w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:bg-gray-100 disabled:cursor-not-allowed transition-colors";

// ─── TextInput ────────────────────────────────────────────────────────
const TextInput: Theme["TextInput"] = ({
	id,
	type,
	value,
	onChange,
	disabled,
	placeholder,
	ariaLabelledBy,
	ariaDescribedBy,
	inputMode,
	minLength,
	maxLength,
}) => (
	<input
		id={id}
		type={type || "text"}
		value={value}
		onChange={(e) => onChange(e.target.value)}
		disabled={disabled}
		placeholder={placeholder}
		aria-labelledby={ariaLabelledBy}
		aria-describedby={ariaDescribedBy || undefined}
		inputMode={inputMode}
		minLength={minLength}
		maxLength={maxLength}
		className={inputClass}
	/>
);

// ─── TextArea ─────────────────────────────────────────────────────────
const TextArea: Theme["TextArea"] = ({
	id,
	value,
	onChange,
	disabled,
	placeholder,
	ariaLabelledBy,
	ariaDescribedBy,
	inputMode,
	minLength,
	maxLength,
}) => (
	<textarea
		id={id}
		value={value}
		onChange={(e) => onChange(e.target.value)}
		disabled={disabled}
		placeholder={placeholder}
		aria-labelledby={ariaLabelledBy}
		aria-describedby={ariaDescribedBy || undefined}
		inputMode={inputMode}
		minLength={minLength}
		maxLength={maxLength}
		className={`${inputClass} resize-none min-h-[6rem]`}
	/>
);

// ─── NumberInput ──────────────────────────────────────────────────────
const NumberInput: Theme["NumberInput"] = ({
	id,
	value,
	onChange,
	disabled,
	placeholder,
	step,
	min,
	max,
	ariaLabelledBy,
	ariaDescribedBy,
	unitLabel,
}) => {
	const unitId = unitLabel ? `${id}-unit` : undefined;
	const describedBy =
		[ariaDescribedBy, unitId].filter(Boolean).join(" ") || undefined;

	return (
		<div className="flex items-stretch w-full">
			<div
				className={`flex items-center w-full border border-gray-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 ${disabled ? "bg-gray-100" : ""}`}
			>
				<input
					id={id}
					type="number"
					value={value ?? ""}
					onChange={(e) =>
						onChange(e.target.value === "" ? undefined : Number(e.target.value))
					}
					disabled={disabled}
					placeholder={placeholder}
					step={step}
					min={min}
					max={max}
					aria-labelledby={ariaLabelledBy}
					aria-describedby={describedBy}
					className="flex-1 min-w-0 px-3 py-2 text-sm border-none outline-none bg-transparent disabled:cursor-not-allowed"
				/>
				{unitLabel && (
					<span
						id={unitId}
						className="px-3 py-2 bg-gray-50 border-l border-gray-300 text-sm text-gray-500"
					>
						{unitLabel}
					</span>
				)}
			</div>
		</div>
	);
};

// ─── DateInput ────────────────────────────────────────────────────────
const DateInput: Theme["DateInput"] = ({
	id,
	value,
	onChange,
	disabled,
	placeholder,
	ariaLabelledBy,
	ariaDescribedBy,
	min,
	max,
}) => (
	<input
		id={id}
		type="date"
		value={value}
		onChange={(e) => onChange(e.target.value)}
		disabled={disabled}
		placeholder={placeholder}
		min={min}
		max={max}
		aria-labelledby={ariaLabelledBy}
		aria-describedby={ariaDescribedBy || undefined}
		className={inputClass}
	/>
);

// ─── DateTimeInput ────────────────────────────────────────────────────
const DateTimeInput: Theme["DateTimeInput"] = ({
	id,
	value,
	onChange,
	disabled,
	placeholder,
	ariaLabelledBy,
	ariaDescribedBy,
	min,
	max,
}) => (
	<input
		id={id}
		type="datetime-local"
		value={value}
		onChange={(e) => onChange(e.target.value)}
		disabled={disabled}
		placeholder={placeholder}
		min={min}
		max={max}
		aria-labelledby={ariaLabelledBy}
		aria-describedby={ariaDescribedBy || undefined}
		className={inputClass}
	/>
);

// ─── TimeInput ────────────────────────────────────────────────────────
const TimeInput: Theme["TimeInput"] = ({
	id,
	value,
	onChange,
	disabled,
	placeholder,
	ariaLabelledBy,
	ariaDescribedBy,
	min,
	max,
}) => (
	<input
		id={id}
		type="time"
		value={value}
		onChange={(e) => onChange(e.target.value)}
		disabled={disabled}
		placeholder={placeholder}
		min={min}
		max={max}
		aria-labelledby={ariaLabelledBy}
		aria-describedby={ariaDescribedBy || undefined}
		className={inputClass}
	/>
);

// ─── SliderInput ──────────────────────────────────────────────────────
const SliderInput: Theme["SliderInput"] = ({
	id,
	value,
	onChange,
	disabled,
	min = 0,
	max = 100,
	step = 1,
	ariaLabelledBy,
	ariaDescribedBy,
	lowerLabel,
	upperLabel,
	unitLabel,
}) => {
	const current = value ?? min;
	const pct = max > min ? ((current - min) / (max - min)) * 100 : 0;

	return (
		<div className={disabled ? "opacity-60" : ""}>
			<input
				id={id}
				type="range"
				min={min}
				max={max}
				step={step}
				value={current}
				disabled={disabled}
				onChange={(e) => onChange(Number(e.target.value))}
				aria-labelledby={ariaLabelledBy}
				aria-describedby={ariaDescribedBy || undefined}
				className="w-full accent-blue-600"
			/>
			<div
				className="flex justify-between text-xs text-gray-500 mt-1"
				aria-hidden="true"
			>
				<span>{lowerLabel ?? min}</span>
				<span className="font-medium text-gray-700">
					{current}
					{unitLabel ? ` ${unitLabel}` : ""}
				</span>
				<span>{upperLabel ?? max}</span>
			</div>
		</div>
	);
};

// ─── SpinnerInput ─────────────────────────────────────────────────────
const SpinnerInput: Theme["SpinnerInput"] = ({
	id,
	value,
	onChange,
	disabled,
	min,
	max,
	step = 1,
	ariaLabelledBy,
	ariaDescribedBy,
	placeholder,
	unitLabel,
}) => {
	const unitId = unitLabel ? `${id}-unit` : undefined;
	const describedBy =
		[ariaDescribedBy, unitId].filter(Boolean).join(" ") || undefined;

	const decrement = () => {
		const v = (value ?? 0) - step;
		if (min !== undefined && v < min) return;
		onChange(v);
	};
	const increment = () => {
		const v = (value ?? 0) + step;
		if (max !== undefined && v > max) return;
		onChange(v);
	};

	return (
		<div className="flex items-center gap-2">
			<div
				className={`flex items-stretch border border-gray-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-blue-500 ${disabled ? "bg-gray-100" : ""}`}
			>
				<button
					type="button"
					onClick={decrement}
					disabled={disabled || (min !== undefined && (value ?? 0) <= min)}
					className="px-3 py-2 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed border-r border-gray-300"
					aria-label="Decrease"
				>
					−
				</button>
				<input
					id={id}
					type="number"
					value={value ?? ""}
					onChange={(e) =>
						onChange(e.target.value === "" ? undefined : Number(e.target.value))
					}
					disabled={disabled}
					placeholder={placeholder}
					min={min}
					max={max}
					step={step}
					aria-labelledby={ariaLabelledBy}
					aria-describedby={describedBy}
					className="w-20 text-center text-sm py-2 border-none outline-none bg-transparent disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
				/>
				<button
					type="button"
					onClick={increment}
					disabled={disabled || (max !== undefined && (value ?? 0) >= max)}
					className="px-3 py-2 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed border-l border-gray-300"
					aria-label="Increase"
				>
					+
				</button>
			</div>
			{unitLabel && (
				<span id={unitId} className="text-sm text-gray-500">
					{unitLabel}
				</span>
			)}
		</div>
	);
};

// ─── FileInput ────────────────────────────────────────────────────────
const FileInput: Theme["FileInput"] = ({
	value,
	id,
	ariaLabelledBy,
	ariaDescribedBy,
	disabled,
	accept,
	onChange,
}) => {
	const inputRef = useRef<HTMLInputElement>(null);

	return (
		<div className="flex items-center gap-2">
			<input
				ref={inputRef}
				id={id}
				type="file"
				accept={accept}
				disabled={disabled}
				onChange={(e) => {
					const file = e.currentTarget.files?.[0];
					onChange?.(file);
					e.currentTarget.value = "";
				}}
				aria-labelledby={ariaLabelledBy}
				aria-describedby={ariaDescribedBy || undefined}
				className="hidden"
			/>
			<button
				type="button"
				onClick={() => inputRef.current?.click()}
				disabled={disabled}
				className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
			>
				{value?.title || value?.url || "Choose file"}
				{value?.size != null && (
					<span className="text-gray-400 ml-1">
						({Math.round(value.size / 1024)} KB)
					</span>
				)}
			</button>
			{value && (
				<button
					type="button"
					onClick={() => onChange?.()}
					disabled={disabled}
					className="text-gray-400 hover:text-gray-600 disabled:opacity-50"
					aria-label="Remove file"
				>
					×
				</button>
			)}
		</div>
	);
};

// ─── SelectInput (combobox) ───────────────────────────────────────────
const SelectInput: Theme["SelectInput"] = ({
	options,
	selectedOption,
	onChange,
	onSearch,
	specifyOtherOption,
	customOptionForm,
	id,
	ariaLabelledBy,
	ariaDescribedBy,
	disabled,
	isLoading,
	placeholder,
}) => {
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	const [activeIdx, setActiveIdx] = useState(-1);
	const containerRef = useRef<HTMLDivElement>(null);
	const listboxId = `${id}-listbox`;

	const allOptions = specifyOtherOption
		? [...options, specifyOtherOption]
		: [...options];

	useEffect(() => {
		const handler = (e: MouseEvent) => {
			if (
				containerRef.current &&
				!containerRef.current.contains(e.target as Node)
			) {
				setOpen(false);
			}
		};
		document.addEventListener("mousedown", handler);
		return () => document.removeEventListener("mousedown", handler);
	}, []);

	const handleKeyDown = useCallback(
		(e: React.KeyboardEvent) => {
			if (
				!open &&
				(e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")
			) {
				e.preventDefault();
				setOpen(true);
				setActiveIdx(0);
				return;
			}
			if (!open) return;
			switch (e.key) {
				case "ArrowDown":
					e.preventDefault();
					setActiveIdx((i) => Math.min(i + 1, allOptions.length - 1));
					break;
				case "ArrowUp":
					e.preventDefault();
					setActiveIdx((i) => Math.max(i - 1, 0));
					break;
				case "Home":
					e.preventDefault();
					setActiveIdx(0);
					break;
				case "End":
					e.preventDefault();
					setActiveIdx(allOptions.length - 1);
					break;
				case "Enter":
					e.preventDefault();
					if (activeIdx >= 0 && activeIdx < allOptions.length) {
						const opt = allOptions[activeIdx];
						if (!opt.disabled) {
							onChange(opt.token);
							setOpen(false);
							setQuery("");
						}
					}
					break;
				case "Escape":
					e.preventDefault();
					setOpen(false);
					break;
			}
		},
		[open, activeIdx, allOptions, onChange],
	);

	const handleSearch = (v: string) => {
		setQuery(v);
		onSearch?.(v);
		if (!open) setOpen(true);
		setActiveIdx(0);
	};

	return (
		<div ref={containerRef} className="relative w-full">
			{onSearch ? (
				<div
					id={id}
					role="combobox"
					aria-expanded={open}
					aria-controls={listboxId}
					aria-activedescendant={
						activeIdx >= 0 ? `${listboxId}-option-${activeIdx}` : undefined
					}
					aria-labelledby={ariaLabelledBy}
					aria-describedby={ariaDescribedBy || undefined}
					onClick={() => {
						if (!disabled) setOpen(true);
					}}
					onKeyDown={handleKeyDown}
					tabIndex={disabled ? -1 : 0}
					className={`${inputClass} text-left flex items-center gap-1 cursor-pointer`}
				>
					{open ? (
						<input
							type="text"
							value={query}
							placeholder={placeholder || "Search..."}
							onChange={(e) => handleSearch(e.target.value)}
							onFocus={() => {
								setOpen(true);
								setQuery("");
							}}
							className="flex-1 min-w-0 border-none outline-none bg-transparent text-sm"
							autoFocus
						/>
					) : (
						<span
							className={`flex-1 truncate ${!selectedOption ? "text-gray-400" : ""}`}
						>
							{selectedOption?.label || placeholder || "Search..."}
						</span>
					)}
					{selectedOption && !disabled && (
						<button
							type="button"
							onClick={(e) => {
								e.stopPropagation();
								onChange(undefined);
								setQuery("");
							}}
							className="flex-shrink-0 text-gray-400 hover:text-gray-600 text-lg leading-none"
							aria-label="Clear selection"
						>
							×
						</button>
					)}
				</div>
			) : (
				<button
					type="button"
					id={id}
					role="combobox"
					aria-expanded={open}
					aria-controls={listboxId}
					aria-activedescendant={
						activeIdx >= 0 ? `${listboxId}-option-${activeIdx}` : undefined
					}
					aria-labelledby={ariaLabelledBy}
					aria-describedby={ariaDescribedBy || undefined}
					disabled={disabled}
					onClick={() => setOpen(!open)}
					onKeyDown={handleKeyDown}
					className={`${inputClass} text-left flex items-center justify-between cursor-pointer`}
				>
					<span
						className={`flex-1 truncate ${!selectedOption ? "text-gray-400" : ""}`}
					>
						{selectedOption?.label || placeholder || "Select..."}
					</span>
					<svg
						className="w-4 h-4 text-gray-400 flex-shrink-0 ml-2"
						fill="none"
						stroke="currentColor"
						viewBox="0 0 24 24"
					>
						<path
							strokeLinecap="round"
							strokeLinejoin="round"
							strokeWidth={2}
							d="M19 9l-7 7-7-7"
						/>
					</svg>
				</button>
			)}

			{isLoading && (
				<div className="absolute right-8 top-1/2 -translate-y-1/2">
					<div className="w-4 h-4 border-2 border-gray-300 border-t-blue-500 rounded-full animate-spin" />
				</div>
			)}

			{open && (
				<div
					id={listboxId}
					role="listbox"
					className="absolute z-10 top-full mt-1 left-0 right-0 max-h-64 overflow-auto bg-white border border-gray-200 rounded-lg shadow-lg"
				>
					{allOptions.length === 0 && (
						<div className="px-3 py-2 text-sm text-gray-400">No options</div>
					)}
					{allOptions.map((opt, idx) => (
						<button
							key={opt.token}
							id={`${listboxId}-option-${idx}`}
							type="button"
							role="option"
							aria-selected={selectedOption?.token === opt.token}
							data-active={idx === activeIdx}
							disabled={opt.disabled}
							onClick={() => {
								onChange(opt.token);
								setOpen(false);
								setQuery("");
							}}
							onMouseEnter={() => setActiveIdx(idx)}
							className={`w-full text-left px-3 py-2 text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
								idx === activeIdx
									? "bg-blue-50 text-blue-700"
									: "hover:bg-gray-50"
							} ${selectedOption?.token === opt.token ? "font-medium" : ""}`}
						>
							{opt.label}
						</button>
					))}
					{customOptionForm && (
						<div className="border-t border-gray-200 p-3">
							{customOptionForm}
						</div>
					)}
				</div>
			)}
		</div>
	);
};

// ─── MultiSelectInput ─────────────────────────────────────────────────
const MultiSelectInput: Theme["MultiSelectInput"] = ({
	options,
	selectedOptions,
	onSelect,
	onDeselect,
	onSearch,
	specifyOtherOption,
	customOptionForm,
	id,
	ariaLabelledBy,
	ariaDescribedBy,
	disabled,
	isLoading,
	placeholder,
}) => {
	const [open, setOpen] = useState(false);
	const [query, setQuery] = useState("");
	const [activeIdx, setActiveIdx] = useState(-1);
	const containerRef = useRef<HTMLDivElement>(null);
	const listboxId = `${id}-listbox`;

	const allOptions = specifyOtherOption
		? [...options, specifyOtherOption]
		: [...options];
	const selectedTokens = new Set(selectedOptions.map((s) => s.token));

	useEffect(() => {
		const handler = (e: MouseEvent) => {
			if (
				containerRef.current &&
				!containerRef.current.contains(e.target as Node)
			) {
				setOpen(false);
			}
		};
		document.addEventListener("mousedown", handler);
		return () => document.removeEventListener("mousedown", handler);
	}, []);

	return (
		<div ref={containerRef} className="relative w-full">
			<div
				className={`flex flex-wrap gap-1.5 items-center border border-gray-300 rounded-lg px-2 py-1.5 min-h-[2.5rem] ${
					disabled ? "bg-gray-100 cursor-not-allowed" : "cursor-text"
				} focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500`}
				onClick={() => !disabled && setOpen(true)}
			>
				{selectedOptions.map((opt) => (
					<span
						key={opt.token}
						className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs"
					>
						{opt.label}
						{!disabled && (
							<button
								type="button"
								onClick={(e) => {
									e.stopPropagation();
									onDeselect(opt.token);
								}}
								className="text-blue-400 hover:text-blue-600"
								aria-label={`Remove ${opt.label}`}
							>
								×
							</button>
						)}
					</span>
				))}
				{onSearch ? (
					<input
						id={id}
						role="combobox"
						aria-expanded={open}
						aria-controls={listboxId}
						aria-labelledby={ariaLabelledBy}
						aria-describedby={ariaDescribedBy || undefined}
						aria-autocomplete="list"
						disabled={disabled}
						value={query}
						placeholder={
							selectedOptions.length === 0 ? placeholder || "Search..." : ""
						}
						onChange={(e) => {
							setQuery(e.target.value);
							onSearch(e.target.value);
							if (!open) setOpen(true);
							setActiveIdx(0);
						}}
						onFocus={() => setOpen(true)}
						className="flex-1 min-w-[8rem] text-sm border-none outline-none bg-transparent py-0.5 disabled:cursor-not-allowed"
					/>
				) : (
					<button
						type="button"
						id={id}
						role="combobox"
						aria-expanded={open}
						aria-controls={listboxId}
						aria-labelledby={ariaLabelledBy}
						aria-describedby={ariaDescribedBy || undefined}
						disabled={disabled}
						onClick={() => setOpen(!open)}
						className="flex-1 min-w-[4rem] text-left text-sm py-0.5 border-none outline-none bg-transparent"
					>
						{selectedOptions.length === 0 && (
							<span className="text-gray-400">
								{placeholder || "Select..."}
							</span>
						)}
					</button>
				)}
				{isLoading && (
					<div className="ml-auto">
						<div className="w-4 h-4 border-2 border-gray-300 border-t-blue-500 rounded-full animate-spin" />
					</div>
				)}
			</div>

			{open && (
				<div
					id={listboxId}
					role="listbox"
					className="absolute z-10 top-full mt-1 left-0 right-0 max-h-64 overflow-auto bg-white border border-gray-200 rounded-lg shadow-lg"
				>
					{allOptions.length === 0 && (
						<div className="px-3 py-2 text-sm text-gray-400">No options</div>
					)}
					{allOptions.map((opt, idx) => {
						const selected = selectedTokens.has(opt.token);
						return (
							<button
								key={opt.token}
								id={`${listboxId}-option-${idx}`}
								type="button"
								role="option"
								aria-selected={selected}
								disabled={opt.disabled}
								onClick={() => {
									if (selected) onDeselect(opt.token);
									else onSelect(opt.token);
									setQuery("");
								}}
								onMouseEnter={() => setActiveIdx(idx)}
								className={`w-full text-left px-3 py-2 text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
									idx === activeIdx ? "bg-blue-50" : "hover:bg-gray-50"
								} ${selected ? "font-medium text-blue-700" : ""}`}
							>
								{opt.label}
							</button>
						);
					})}
					{customOptionForm && (
						<div className="border-t border-gray-200 p-3">
							{customOptionForm}
						</div>
					)}
				</div>
			)}
		</div>
	);
};

// ─── RadioButton ──────────────────────────────────────────────────────
const RadioButton: Theme["RadioButton"] = ({
	id,
	groupName,
	value,
	checked,
	onChange,
	ariaLabelledBy,
	ariaDescribedBy,
	disabled,
	label,
}) => (
	<label
		className={`inline-flex items-center gap-2 text-sm text-gray-700 ${disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
	>
		<input
			id={id}
			name={groupName}
			type="radio"
			value={value}
			checked={checked}
			disabled={disabled}
			onChange={onChange}
			aria-labelledby={ariaLabelledBy}
			aria-describedby={ariaDescribedBy || undefined}
			className="accent-blue-600 w-4 h-4"
		/>
		{label && <span>{label}</span>}
	</label>
);

// ─── RadioButtonList ──────────────────────────────────────────────────
const RadioButtonList: Theme["RadioButtonList"] = ({
	options,
	selectedOption,
	onChange,
	specifyOtherOption,
	customOptionForm,
	id,
	ariaLabelledBy,
	ariaDescribedBy,
	disabled,
	isLoading,
}) => {
	const allOptions = specifyOtherOption
		? [...options, specifyOtherOption]
		: [...options];

	return (
		<div
			id={id}
			role="radiogroup"
			aria-labelledby={ariaLabelledBy}
			aria-describedby={ariaDescribedBy || undefined}
		>
			<div className="flex flex-col gap-2">
				{allOptions.map((opt, idx) => (
					<label
						key={opt.token}
						className={`inline-flex items-center gap-2 text-sm text-gray-700 ${disabled || opt.disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
					>
						<input
							type="radio"
							name={id}
							value={opt.token}
							checked={selectedOption?.token === opt.token}
							disabled={disabled || opt.disabled}
							onChange={() => onChange(opt.token)}
							aria-labelledby={`${id}-option-${idx}`}
							className="accent-blue-600 w-4 h-4"
						/>
						<span id={`${id}-option-${idx}`}>{opt.label}</span>
					</label>
				))}
			</div>
			{isLoading && <OptionsLoading isLoading={true} />}
			{customOptionForm && <div className="mt-2 pl-6">{customOptionForm}</div>}
		</div>
	);
};

// ─── Checkbox ─────────────────────────────────────────────────────────
const Checkbox: Theme["Checkbox"] = ({
	id,
	checked,
	onChange,
	ariaLabelledBy,
	ariaDescribedBy,
	disabled,
	label,
}) => (
	<label
		className={`inline-flex items-center gap-2 text-sm text-gray-700 ${disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
	>
		<input
			id={id}
			type="checkbox"
			checked={checked}
			disabled={disabled}
			onChange={onChange}
			aria-labelledby={ariaLabelledBy}
			aria-describedby={ariaDescribedBy || undefined}
			className="accent-blue-600 w-4 h-4 rounded"
		/>
		{label && <span>{label}</span>}
	</label>
);

// ─── CheckboxList ─────────────────────────────────────────────────────
const CheckboxList: Theme["CheckboxList"] = ({
	options,
	selectedOptions,
	onSelect,
	onDeselect,
	specifyOtherOption,
	customOptionForm,
	id,
	ariaLabelledBy,
	ariaDescribedBy,
	disabled,
	isLoading,
}) => {
	const allOptions = specifyOtherOption
		? [...options, specifyOtherOption]
		: [...options];
	const selectedTokens = new Set(selectedOptions.map((s) => s.token));

	return (
		<div
			id={id}
			role="group"
			aria-labelledby={ariaLabelledBy}
			aria-describedby={ariaDescribedBy || undefined}
		>
			<div className="flex flex-col gap-2">
				{allOptions.map((opt, idx) => {
					const isSelected = selectedTokens.has(opt.token);
					return (
						<div key={opt.token}>
							<label
								className={`inline-flex items-center gap-2 text-sm text-gray-700 ${disabled || opt.disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
							>
								<input
									type="checkbox"
									name={id}
									checked={isSelected}
									disabled={disabled || opt.disabled}
									onChange={(e) =>
										e.target.checked
											? onSelect(opt.token)
											: onDeselect(opt.token)
									}
									aria-labelledby={`${id}-option-${idx}`}
									className="accent-blue-600 w-4 h-4 rounded"
								/>
								<span id={`${id}-option-${idx}`}>{opt.label}</span>
							</label>
							{selectedOptions.find((s) => s.token === opt.token)?.errors}
						</div>
					);
				})}
			</div>
			{isLoading && <OptionsLoading isLoading={true} />}
			{customOptionForm && <div className="mt-2 pl-6">{customOptionForm}</div>}
		</div>
	);
};

// ─── CustomOptionForm ─────────────────────────────────────────────────
const CustomOptionForm: Theme["CustomOptionForm"] = ({
	content,
	errors,
	onCancel,
	onSubmit,
	canSubmit,
}) => (
	<div className="flex flex-col gap-2">
		<div>{content}</div>
		{errors}
		<div className="flex gap-2">
			<button
				type="button"
				onClick={onCancel}
				className="px-3 py-1.5 text-sm text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
			>
				Cancel
			</button>
			<button
				type="button"
				onClick={onSubmit}
				disabled={canSubmit === false}
				className="px-3 py-1.5 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
			>
				OK
			</button>
		</div>
	</div>
);

// ─── Label ────────────────────────────────────────────────────────────
const Label: Theme["Label"] = ({
	prefix,
	children,
	id,
	htmlFor,
	required,
	help,
	legal,
	flyover,
	as,
}) => {
	const isLegend = as === "legend";
	const isText = as === "text";
	const Tag = isLegend || isText ? "div" : "label";

	return (
		<Tag htmlFor={!isLegend && !isText ? htmlFor : undefined}>
			<div className="flex items-center gap-1.5 flex-wrap">
				<span
					id={id}
					className={`inline-flex items-center gap-1 ${
						isLegend
							? "text-lg font-semibold text-gray-900 pb-1 border-b border-gray-200 w-full mb-1"
							: isText
								? "text-sm text-gray-500"
								: "text-sm font-medium text-gray-700"
					}`}
				>
					{prefix && <span>{prefix}</span>}
					{children}
					{required && (
						<span className="text-red-500 ml-0.5" aria-hidden="true">
							*
						</span>
					)}
				</span>
				{help}
				{legal}
				{flyover}
			</div>
		</Tag>
	);
};

// ─── Errors ───────────────────────────────────────────────────────────
const Errors: Theme["Errors"] = ({ id, messages }) => {
	if (messages.length === 0) return null;
	return (
		<ul
			id={id}
			role="alert"
			className="flex flex-col gap-0.5 text-sm text-red-600 list-none p-0"
		>
			{messages.map((msg, idx) => (
				<li key={idx}>{msg}</li>
			))}
		</ul>
	);
};

// ─── ErrorSummary ─────────────────────────────────────────────────────
const ErrorSummary: Theme["ErrorSummary"] = ({
	id,
	title,
	description,
	items,
}) => {
	const ref = useRef<HTMLDivElement>(null);
	useEffect(() => {
		ref.current?.focus();
	}, []);

	if (items.length === 0) return null;
	return (
		<div
			ref={ref}
			id={id}
			role="alert"
			tabIndex={-1}
			className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800 focus:outline-2 focus:outline-red-500 focus:outline-offset-2"
		>
			{title && (
				<h2 className="text-lg font-bold text-gray-900 mb-1">{title}</h2>
			)}
			{description && (
				<p className="text-sm text-gray-600 mb-2">{description}</p>
			)}
			<ul className="flex flex-col gap-1 pl-5 text-sm">
				{items.map((item, idx) => (
					<li key={idx}>
						{item.href ? (
							<a
								href={item.href}
								className="text-red-700 underline hover:text-red-900"
							>
								{item.message}
							</a>
						) : (
							item.message
						)}
					</li>
				))}
			</ul>
		</div>
	);
};

// ─── QuestionScaffold ─────────────────────────────────────────────────
const QuestionScaffold: Theme["QuestionScaffold"] = ({
	linkId,
	header,
	children,
	errors,
}) => (
	<div data-linkid={linkId} className="flex flex-col gap-1">
		{header}
		{children}
		{errors}
	</div>
);

// ─── OptionsLoading ───────────────────────────────────────────────────
const OptionsLoading: Theme["OptionsLoading"] = ({ isLoading }) => {
	if (!isLoading) return null;
	return (
		<div
			role="status"
			aria-live="polite"
			className="flex items-center gap-2 text-sm text-gray-500 py-1"
		>
			<div className="w-3.5 h-3.5 border-2 border-gray-300 border-t-blue-500 rounded-full animate-spin" />
			<span className="sr-only">Loading options…</span>
		</div>
	);
};

// ─── Help ─────────────────────────────────────────────────────────────
const Help: Theme["Help"] = ({ id, children, ariaLabel }) => (
	<span className="relative inline-flex items-center group">
		<button
			type="button"
			aria-describedby={id}
			aria-label={ariaLabel}
			className="inline-flex items-center justify-center w-4 h-4 rounded-full border border-gray-300 text-gray-500 text-xs cursor-help bg-white hover:bg-gray-100"
		>
			?
		</button>
		<div
			role="tooltip"
			aria-hidden="true"
			className="absolute bottom-full left-1/2 -translate-x-1/2 -translate-y-1 mb-1 max-w-xs bg-gray-800 text-white text-xs px-2.5 py-1.5 rounded-md shadow-lg opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-10 whitespace-normal"
		>
			{children}
		</div>
		<span id={id} className="sr-only">
			{children}
		</span>
	</span>
);

// ─── Legal ────────────────────────────────────────────────────────────
const Legal: Theme["Legal"] = ({ id, children, ariaLabel }) => (
	<span className="relative inline-flex items-center group">
		<button
			type="button"
			aria-describedby={id}
			aria-label={ariaLabel}
			className="inline-flex items-center justify-center w-5 h-5 rounded border border-orange-400 bg-orange-50 text-orange-600 text-sm cursor-pointer hover:bg-orange-100"
		>
			§
		</button>
		<div
			role="dialog"
			aria-hidden="true"
			className="absolute bottom-full left-1/2 -translate-x-1/2 -translate-y-1 mb-1 max-w-sm bg-yellow-900 text-white text-xs px-3 py-2 rounded-md shadow-lg opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-10 leading-relaxed"
		>
			{children}
		</div>
		<span id={id} className="sr-only">
			{children}
		</span>
	</span>
);

// ─── Flyover ──────────────────────────────────────────────────────────
const Flyover: Theme["Flyover"] = ({ id, children, ariaLabel }) => (
	<span className="relative inline-flex items-center group">
		<button
			type="button"
			aria-describedby={id}
			aria-label={ariaLabel}
			className="inline-flex items-center justify-center w-4 h-4 rounded-full border border-gray-300 bg-indigo-50 text-indigo-600 text-xs cursor-pointer hover:bg-indigo-100"
		>
			i
		</button>
		<div
			role="tooltip"
			aria-hidden="true"
			className="absolute bottom-full left-1/2 -translate-x-1/2 -translate-y-1 mb-1 max-w-xs bg-indigo-900 text-white text-xs px-2.5 py-1.5 rounded-md shadow-lg opacity-0 pointer-events-none group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-10"
		>
			{children}
		</div>
		<span id={id} className="sr-only">
			{children}
		</span>
	</span>
);

// ─── Header ───────────────────────────────────────────────────────────
const Header: Theme["Header"] = ({ linkId, children }) => (
	<div data-linkid={linkId} className="flex flex-col gap-1">
		{children}
	</div>
);

// ─── Footer ───────────────────────────────────────────────────────────
const Footer: Theme["Footer"] = ({ linkId, children }) => (
	<div data-linkid={linkId} className="flex flex-col gap-1">
		{children}
	</div>
);

// ─── DisplayRenderer ──────────────────────────────────────────────────
const DisplayRenderer: Theme["DisplayRenderer"] = ({ linkId, children }) => (
	<div data-linkid={linkId} className="text-sm text-gray-700">
		{children}
	</div>
);

// ─── Form ─────────────────────────────────────────────────────────────
const Form: Theme["Form"] = ({
	onSubmit,
	onCancel,
	children,
	pagination,
	title,
	description,
	errors,
	before,
	after,
}) => {
	const handleCancel = () => window.history.back();

	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				onSubmit?.();
			}}
			className="flex flex-col gap-6 w-full"
		>
			{(title || description) && (
				<div className="flex flex-col gap-1">
					{title && (
						<h1 className="text-xl font-bold text-gray-900">{title}</h1>
					)}
					{description && (
						<p className="text-sm text-gray-500">{description}</p>
					)}
				</div>
			)}
			{errors}
			{before}
			{children}
			{after}
			{pagination && (
				<div className="flex items-center justify-between gap-4">
					<button
						type="button"
						onClick={pagination.onPrev}
						disabled={pagination.disabledPrev}
						className="px-4 py-2.5 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
					>
						Previous
					</button>
					<span className="text-sm text-gray-500">
						{pagination.current} / {pagination.total}
					</span>
					<button
						type="button"
						onClick={pagination.onNext}
						disabled={pagination.disabledNext}
						className="px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
					>
						Next
					</button>
				</div>
			)}
			{(onSubmit || onCancel) && !pagination && (
				<div className="flex flex-wrap gap-3 justify-end pt-4">
					<button
						type="button"
						onClick={handleCancel}
						className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
					>
						Cancel
					</button>
					{onSubmit && (
						<button
							type="submit"
							className="px-4 py-2 text-sm font-medium text-white bg-blue-500 rounded-lg hover:bg-blue-600 transition-colors"
						>
							Submit
						</button>
					)}
				</div>
			)}
		</form>
	);
};

// ─── Stack ────────────────────────────────────────────────────────────
const Stack: Theme["Stack"] = ({ children }) => (
	<div className="flex flex-col gap-4">{children}</div>
);

// ─── AnswerList ───────────────────────────────────────────────────────
const AnswerList: Theme["AnswerList"] = ({
	children,
	onAdd,
	canAdd,
	addLabel,
}) => (
	<div className="flex flex-col gap-3">
		{children}
		{onAdd && (
			<div>
				<button
					type="button"
					onClick={onAdd}
					disabled={canAdd === false}
					className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 border border-gray-300 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
				>
					+ {addLabel || "Add"}
				</button>
			</div>
		)}
	</div>
);

// ─── AnswerScaffold ───────────────────────────────────────────────────
const AnswerScaffold: Theme["AnswerScaffold"] = ({
	control,
	onRemove,
	canRemove,
	errors,
	children,
}) => (
	<div className="flex flex-col gap-1">
		<div className="flex items-start gap-2">
			<div className="flex-1 min-w-0">{control}</div>
			{onRemove && (
				<button
					type="button"
					onClick={onRemove}
					disabled={canRemove === false}
					className="flex-shrink-0 p-1.5 text-gray-400 hover:text-red-500 disabled:opacity-40 disabled:cursor-not-allowed"
					aria-label="Remove"
				>
					×
				</button>
			)}
		</div>
		{children}
		{errors}
	</div>
);

// ─── GroupList ─────────────────────────────────────────────────────────
const GroupList: Theme["GroupList"] = ({
	linkId,
	header,
	children,
	onAdd,
	canAdd,
	addLabel,
}) => (
	<div data-linkid={linkId} className="flex flex-col gap-4">
		{header}
		<div className="flex flex-col gap-4">{children}</div>
		{onAdd && (
			<div>
				<button
					type="button"
					onClick={onAdd}
					disabled={canAdd === false}
					className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-700 bg-gray-100 border border-gray-300 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
				>
					+ {addLabel || "Add"}
				</button>
			</div>
		)}
	</div>
);

// ─── GroupScaffold ────────────────────────────────────────────────────
const GroupScaffold: Theme["GroupScaffold"] = ({
	header,
	children,
	errors,
	onRemove,
	canRemove,
	removeLabel,
}) => (
	<div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm flex flex-col gap-4">
		{header}
		{children}
		{errors}
		{onRemove && (
			<div className="flex justify-end">
				<button
					type="button"
					onClick={onRemove}
					disabled={canRemove === false}
					className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
				>
					{removeLabel || "Remove"}
				</button>
			</div>
		)}
	</div>
);

// ─── Table ────────────────────────────────────────────────────────────
const Table: Theme["Table"] = ({ columns, rows }) => {
	const hasRowHeaders = rows.some((r) => r.content);
	const hasRemove = rows.some((r) => r.onRemove);

	return (
		<div className="overflow-x-auto">
			<table className="w-full border-collapse">
				<thead>
					<tr>
						{hasRowHeaders && (
							<th
								className="border border-gray-200 p-2 text-left text-sm font-normal"
								aria-hidden="true"
							/>
						)}
						{columns.map((col) => (
							<th
								key={col.token}
								scope="col"
								className="border border-gray-200 p-2 text-left text-sm font-normal min-w-[10rem]"
							>
								{col.content}
								{col.errors}
								{col.isLoading && <OptionsLoading isLoading={true} />}
							</th>
						))}
						{hasRemove && (
							<th className="border border-gray-200 p-2" aria-hidden="true" />
						)}
					</tr>
				</thead>
				<tbody>
					{rows.map((row) => (
						<tr key={row.token}>
							{hasRowHeaders && (
								<th
									scope="row"
									className="border border-gray-200 p-2 text-left text-sm font-normal"
								>
									{row.content}
									{row.errors}
									{row.isLoading && <OptionsLoading isLoading={true} />}
								</th>
							)}
							{row.cells.map((cell) => (
								<td
									key={cell.token}
									className="border border-gray-200 p-2 align-top"
								>
									{cell.content}
								</td>
							))}
							{hasRemove && (
								<td className="border border-gray-200 p-2 align-top">
									{row.onRemove && (
										<button
											type="button"
											onClick={row.onRemove}
											disabled={row.canRemove === false}
											className="text-sm text-red-600 hover:text-red-800 disabled:opacity-50"
											aria-label={row.removeLabel || "Remove"}
										>
											×
										</button>
									)}
								</td>
							)}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
};

// ─── InputGroup ───────────────────────────────────────────────────────
const InputGroup: Theme["InputGroup"] = ({ children, spans }) => {
	const cols = spans.map((s) => `${s}fr`).join(" ");
	return (
		<div
			className="flex gap-2"
			style={{ display: "grid", gridTemplateColumns: cols }}
		>
			{children}
		</div>
	);
};

// ─── TabContainer ─────────────────────────────────────────────────────
const TabContainer: Theme["TabContainer"] = ({
	header,
	items,
	value,
	onChange,
	errors,
	linkId,
}) => {
	const scrollRef = useRef<HTMLDivElement>(null);

	return (
		<div data-linkid={linkId} className="flex flex-col gap-3">
			{header}
			<div className="relative">
				<div ref={scrollRef} className="overflow-x-auto scrollbar-hide">
					<div
						role="tablist"
						className="inline-flex gap-1 min-w-full px-1 relative"
					>
						{items.map((item, idx) => (
							<button
								key={item.token}
								role="tab"
								type="button"
								id={item.buttonId}
								aria-selected={idx === value}
								aria-controls={item.panelId}
								onClick={() => onChange(idx)}
								className={`flex-shrink-0 px-3.5 py-2 text-sm rounded-t-lg border border-b-0 whitespace-nowrap transition-colors ${
									idx === value
										? "bg-white border-gray-300 text-gray-900 relative z-10"
										: "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50"
								}`}
							>
								{item.label}
							</button>
						))}
						<div className="absolute bottom-0 left-0 right-0 h-px bg-gray-300 z-0" />
					</div>
				</div>
			</div>
			{items[value] && (
				<div
					role="tabpanel"
					id={items[value].panelId}
					aria-labelledby={items[value].buttonId}
					className="pt-1"
				>
					{items[value].content}
				</div>
			)}
			{errors}
		</div>
	);
};

// ─── OptionDisplay ────────────────────────────────────────────────────
const OptionDisplay: Theme["OptionDisplay"] = ({ children, prefix }) => (
	<span className="inline-flex items-center gap-1">
		{prefix && <span className="text-gray-500">{prefix}</span>}
		{children}
	</span>
);

// ─── SignatureInput ───────────────────────────────────────────────────
const SignatureInput: Theme["SignatureInput"] = ({ id, disabled }) => (
	<div
		id={id}
		className={`border border-gray-300 rounded-lg p-4 text-center text-sm text-gray-400 ${disabled ? "bg-gray-100" : ""}`}
	>
		Signature capture is not supported
	</div>
);

// ─── LanguageSelector ────────────────────────────────────────────────
const LanguageSelector: Theme["LanguageSelector"] = ({
	options,
	value,
	onChange,
}) => (
	<select
		value={value}
		onChange={(e) => onChange(e.target.value)}
		className="px-2 py-1 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
	>
		{options.map((opt) => (
			<option key={opt.value} value={opt.value}>
				{opt.label}
			</option>
		))}
	</select>
);

// ─── Link ─────────────────────────────────────────────────────────────
const Link: Theme["Link"] = ({ href, children, target, rel }) => (
	<a
		href={href}
		target={target}
		rel={rel}
		className="text-blue-600 underline hover:text-blue-800"
	>
		{children}
	</a>
);

// ─── Export theme ─────────────────────────────────────────────────────
export const theme: Theme = {
	TextInput,
	TextArea,
	NumberInput,
	DateInput,
	DateTimeInput,
	TimeInput,
	SliderInput,
	SpinnerInput,
	OptionDisplay,
	SelectInput,
	RadioButton,
	RadioButtonList,
	Checkbox,
	CheckboxList,
	MultiSelectInput,
	CustomOptionForm,
	Errors,
	Label,
	QuestionScaffold,
	OptionsLoading,
	Help,
	Legal,
	Flyover,
	Header,
	Footer,
	Form,
	Stack,
	AnswerList,
	AnswerScaffold,
	GroupList,
	GroupScaffold,
	Table,
	InputGroup,
	FileInput,
	SignatureInput,
	DisplayRenderer,
	TabContainer,
	Link,
	LanguageSelector,
};
