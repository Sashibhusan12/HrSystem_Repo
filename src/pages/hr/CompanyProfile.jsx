import React, { useEffect, useState, useRef, useCallback } from "react";
import {
    Check,
    AlertCircle,
    Loader2,
    X,
    RotateCcw,
    Save,
    ChevronLeft,
    ChevronRight,
    ImagePlus,
    ShieldCheck
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import "../../styles/tenant.css";


const INITIAL_FORM = {

    CompanyId: null,

    // Section 1: Basic Information
    CompanyCode: "",
    LegalCompanyName: "",
    DisplayName: "",
    Email: "",
    Phone: "",
    Website: "",
    LogoUrl: "",

    // Section 2: Registration Details
    GstNumber: "",
    Pan: "",
    Tan: "",
    Cin: "",
    PfNumber: "",
    EsiNumber: "",

    // Section 3: Address
    RegisteredAddress: "",
    CorporateAddress: "",
    Country: "",
    State: "",
    City: "",
    PinCode: "",

    // Section 4: HR Settings
    TimeZone: "(UTC +05:30) India",
    Currency: "INR",
    DateFormat: "dd/MM/yyyy",
    FinancialYearStart: "01-Apr",

    // Section 5: Status
    IsActive: true

};

// Longest value each field can store (HR_COMPANY columns; also checked by the API).
const LIMITS = {
    CompanyCode: 20, LegalCompanyName: 200, DisplayName: 150, Email: 150, Phone: 15, Website: 200,
    GstNumber: 15, Pan: 10, Tan: 10, Cin: 21, PfNumber: 50, EsiNumber: 50,
    RegisteredAddress: 500, CorporateAddress: 500, Country: 100, State: 100, City: 100, PinCode: 10
};

const PAGE_SIZE = 5;

// Left-rail clauses. Numbered because the source spec genuinely defines
// five ordered sections - the numbering carries real structure, not decor.
const SECTIONS = [
    { id: "clause-basic", num: "01", label: "Basic Information" },
    { id: "clause-registration", num: "02", label: "Registration Details" },
    { id: "clause-address", num: "03", label: "Address" },
    { id: "clause-settings", num: "04", label: "HR Settings" },
    { id: "clause-status", num: "05", label: "Status" }
];


function Toast({ type, message, onClose }) {
    // auto-dismiss after 4s
    useEffect(() => {
        if (!message) return undefined;
        const t = setTimeout(() => onClose && onClose(), 4000);
        return () => clearTimeout(t);
    }, [message]); // eslint-disable-line react-hooks/exhaustive-deps


    if (!message) return null;

    return (

        <div className={`cp-toast cp-toast--${type}`}>

            {

                type === "success"
                    ? <Check size={15} />
                    : <AlertCircle size={15} />

            }

            <span>{message}</span>

            <button onClick={onClose} aria-label="Dismiss">
                <X size={12} />
            </button>

        </div>

    );

}


function Field({ label, required, error, hint, children }) {

    return (

        <div className="cp-field">

            <label>
                {label}
                {required && <span className="cp-req">*</span>}
            </label>

            {children}

            {error
                ? <small className="cp-error" role="alert">{error}</small>
                : hint && <small style={{ color: "var(--cp-ink-soft)" }}>{hint}</small>}

        </div>

    );

}


export default function CompanyProfile() {



    const {
        getCompanyProfile,
        createCompany,
        updateCompany,
        getTenants,
        uploadCompanyLogo,
        getCompanyHistory
    } = useAuth();



    const [form, setForm] = useState(INITIAL_FORM);

    const [originalForm, setOriginalForm] = useState(INITIAL_FORM);

    const [mode, setMode] = useState("create"); // "create" | "update"

    const [loading, setLoading] = useState(false);

    const [initializing, setInitializing] = useState(true);

    const [toast, setToast] = useState(null);

    const [errors, setErrors] = useState({});

    const [logoFile, setLogoFile] = useState(null);

    const [logoPreview, setLogoPreview] = useState("");

    const [uploadingLogo, setUploadingLogo] = useState(false);

    const [dragOver, setDragOver] = useState(false);

    const [history, setHistory] = useState([]);

    const [historyPage, setHistoryPage] = useState(1);

    const [historyTotalPages, setHistoryTotalPages] = useState(1);

    const [historyLoading, setHistoryLoading] = useState(false);

    const [activeSection, setActiveSection] = useState(SECTIONS[0].id);

    const sectionRefs = useRef({});


    useEffect(() => {

        init();

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);


    useEffect(() => {

        if (mode === "update" && form.CompanyId) {

            loadHistory(historyPage);

        }

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [historyPage, mode, form.CompanyId]);


    // Lightweight scrollspy - highlights the clause rail entry whose
    // section is currently most visible in the viewport.
    useEffect(() => {

        const observer = new IntersectionObserver(

            (entries) => {

                const visible = entries
                    .filter(e => e.isIntersecting)
                    .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

                if (visible) {
                    setActiveSection(visible.target.id);
                }

            },

            { rootMargin: "-15% 0px -60% 0px", threshold: [0.1, 0.25, 0.5] }

        );

        SECTIONS.forEach(s => {

            const el = sectionRefs.current[s.id];

            if (el) observer.observe(el);

        });

        return () => observer.disconnect();

    }, []);


    const scrollToSection = (id) => (e) => {

        e.preventDefault();

        sectionRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" });

        setActiveSection(id);

    };



    // Normalizes a company record from the API regardless of PascalCase /
    // camelCase field naming coming from the backend.
    const normalizeCompany = (c) => ({

        CompanyId: c.companyId ?? c.CompanyId,

        CompanyCode: c.companyCode ?? c.CompanyCode ?? "",
        LegalCompanyName: c.legalCompanyName ?? c.LegalCompanyName ?? "",
        DisplayName: c.displayName ?? c.DisplayName ?? "",
        Email: c.email ?? c.Email ?? "",
        Phone: c.phone ?? c.Phone ?? "",
        Website: c.website ?? c.Website ?? "",
        LogoUrl: c.logoUrl ?? c.LogoUrl ?? "",

        GstNumber: c.gstNumber ?? c.GstNumber ?? "",
        Pan: c.pan ?? c.Pan ?? "",
        Tan: c.tan ?? c.Tan ?? "",
        Cin: c.cin ?? c.Cin ?? "",
        PfNumber: c.pfNumber ?? c.PfNumber ?? "",
        EsiNumber: c.esiNumber ?? c.EsiNumber ?? "",

        RegisteredAddress: c.registeredAddress ?? c.RegisteredAddress ?? "",
        CorporateAddress: c.corporateAddress ?? c.CorporateAddress ?? "",
        Country: c.country ?? c.Country ?? "",
        State: c.state ?? c.State ?? "",
        City: c.city ?? c.City ?? "",
        PinCode: c.pinCode ?? c.PinCode ?? "",

        TimeZone: c.timeZone ?? c.TimeZone ?? "(UTC +05:30) India",
        Currency: c.currency ?? c.Currency ?? "INR",
        DateFormat: c.dateFormat ?? c.DateFormat ?? "dd/MM/yyyy",
        FinancialYearStart: c.financialYearStart ?? c.FinancialYearStart ?? "01-Apr",

        IsActive: c.isActive ?? c.IsActive ?? true

    });


    const normalizeTenant = (t) => ({

        LegalCompanyName: t.companyName ?? t.CompanyName ?? "",
        DisplayName: t.displayName ?? t.DisplayName ?? "",
        Email: t.companyEmail ?? t.CompanyEmail ?? "",
        Phone: t.companyPhone ?? t.CompanyPhone ?? ""

    });


    const init = async () => {

        setInitializing(true);

        const res = await getCompanyProfile();

        // Company already exists -> Update mode
        if (res.success && res.data) {

            const normalized = normalizeCompany(res.data);

            setForm(normalized);

            setOriginalForm(normalized);

            setLogoPreview(normalized.LogoUrl || "");

            setMode("update");

        } else {

            // No company yet -> Create mode, prefill from Tenant
            const tenantRes = await getTenants();

            if (tenantRes.success && tenantRes.data) {

                const prefill = {

                    ...INITIAL_FORM,

                    // GET /Tenant returns a list; for a company user it holds only their own tenant.
                    ...normalizeTenant(Array.isArray(tenantRes.data) ? (tenantRes.data[0] ?? {}) : tenantRes.data)

                };

                setForm(prefill);

                setOriginalForm(prefill);

            } else {

                setForm(INITIAL_FORM);

                setOriginalForm(INITIAL_FORM);

            }

            setMode("create");

        }

        setInitializing(false);

    };


    const loadHistory = async (page) => {

        if (!getCompanyHistory) return;

        setHistoryLoading(true);

        const res = await getCompanyHistory({ page, pageSize: PAGE_SIZE });

        if (res.success) {

            setHistory(res.data?.items || res.data || []);

            const total = res.data?.totalCount ?? (res.data?.items || res.data || []).length;

            setHistoryTotalPages(Math.max(1, Math.ceil(total / PAGE_SIZE)));

        }

        setHistoryLoading(false);

    };


    const change = (field) => (e) => {

        const value = e.target.type === "checkbox"
            ? e.target.checked
            : e.target.value;

        setForm(prev => ({

            ...prev,

            [field]: value

        }));

    };


    const selectLogoFile = (file) => {

        if (!file) return;

        setLogoFile(file);

        setLogoPreview(URL.createObjectURL(file));

    };


    const onLogoSelect = (e) => selectLogoFile(e.target.files?.[0]);


    const onLogoDrop = useCallback((e) => {

        e.preventDefault();

        setDragOver(false);

        selectLogoFile(e.dataTransfer.files?.[0]);

    }, []);


    const validateForm = () => {

        let newErrors = {};

        if (!form.CompanyCode.trim())
            newErrors.CompanyCode = "Company Code is required";

        if (!form.LegalCompanyName.trim())
            newErrors.LegalCompanyName = "Legal Company Name is required";

        if (!form.DisplayName.trim())
            newErrors.DisplayName = "Display Name is required";

        if (!form.Email.trim())
            newErrors.Email = "Email is required";

        else if (!/^\S+@\S+\.\S+$/.test(form.Email))
            newErrors.Email = "Invalid email format";

        if (!form.Phone.trim())
            newErrors.Phone = "Phone is required";

        else if (!/^[0-9]{10,15}$/.test(form.Phone))
            newErrors.Phone = "Phone must be 10-15 digits";

        if (form.Website && !/^https?:\/\/.+\..+/.test(form.Website))
            newErrors.Website = "Enter a valid URL (e.g. https://example.com)";

        if (form.GstNumber && form.GstNumber.trim().length !== 15)
            newErrors.GstNumber = "GST Number must be 15 characters";

        if (form.Pan && form.Pan.trim().length !== 10)
            newErrors.Pan = "PAN must be 10 characters";

        // Values filled in from the tenant record can be longer than this form allows.
        Object.entries(LIMITS).forEach(([field, max]) => {
            if (!newErrors[field] && (form[field] || "").length > max)
                newErrors[field] = `Use at most ${max} characters`;
        });

        setErrors(newErrors);

        return Object.keys(newErrors).length === 0;

    };


    const reset = () => {

        setForm(originalForm);

        setErrors({});

        setLogoFile(null);

        setLogoPreview(originalForm.LogoUrl || "");

        setToast(null);

    };


    const save = async (e) => {

        e.preventDefault();

        if (!validateForm()) {
            // The Save button is far below most fields, so take the user to the first problem.
            setToast({ type: "error", message: "Please fix the highlighted fields" });
            setTimeout(() => {
                const first = document.querySelector(".cp-root .cp-input-error");
                first?.scrollIntoView({ block: "center" });
                first?.focus({ preventScroll: true });
            }, 0);
            return;
        }

        setLoading(true);

        let logoUrl = form.LogoUrl;

        if (logoFile && uploadCompanyLogo) {

            setUploadingLogo(true);

            const logoRes = await uploadCompanyLogo(logoFile);

            setUploadingLogo(false);

            if (logoRes.success) {

                logoUrl = logoRes.data?.logoUrl || logoRes.data?.LogoUrl || logoUrl;

            } else {

                setLoading(false);

                setToast({
                    type: "error",
                    message: logoRes.message || "Logo upload failed"
                });

                return;

            }

        }

        const payload = {

            ...(form.CompanyId ? { companyId: form.CompanyId } : {}),

            companyCode: form.CompanyCode,
            legalCompanyName: form.LegalCompanyName,
            displayName: form.DisplayName,
            email: form.Email,
            phone: form.Phone,
            website: form.Website,
            logoUrl: logoUrl,

            gstNumber: form.GstNumber,
            pan: form.Pan,
            tan: form.Tan,
            cin: form.Cin,
            pfNumber: form.PfNumber,
            esiNumber: form.EsiNumber,

            registeredAddress: form.RegisteredAddress,
            corporateAddress: form.CorporateAddress,
            country: form.Country,
            state: form.State,
            city: form.City,
            pinCode: form.PinCode,

            timeZone: form.TimeZone,
            currency: form.Currency,
            dateFormat: form.DateFormat,
            financialYearStart: form.FinancialYearStart,

            isActive: form.IsActive

        };

        const result = mode === "update"
            ? await updateCompany(payload)
            : await createCompany(payload);

        setLoading(false);

        if (result.success) {

            const normalized = normalizeCompany(result.data || payload);

            setForm(normalized);

            setOriginalForm(normalized);

            setLogoFile(null);

            setLogoPreview(normalized.LogoUrl || "");

            setMode("update");

            setToast({

                type: "success",

                message: mode === "update"
                    ? "Company profile updated successfully"
                    : "Company profile saved successfully"

            });

            if (mode === "update") {

                loadHistory(historyPage);

            }

        } else {

            setToast({

                type: "error",

                message: result.message

            });

        }

    };


    if (initializing) {

        return (

            <div className="cp-loading">
                <Loader2 className="cp-spin" size={20} />
                <span>Retrieving company profile…</span>
            </div>

        );

    }


    return (

        <div className="cp-root">

            <style>{`

                /* Company Profile — Evergreen Registry. Colours are theme tokens
                   (theme.css), so body.theme-dark re-themes this page too. */
                .cp-root {
                    --cp-ink: var(--c-ink);
                    --cp-ink-soft: var(--c-ink-2);
                    --cp-canvas: var(--c-sunken);
                    --cp-panel: var(--c-surface);
                    --cp-line: var(--c-line);
                    --cp-accent: var(--c-jade);
                    --cp-accent-soft: var(--c-jade-soft);
                    --cp-gold: var(--c-saffron);
                    --cp-gold-soft: var(--c-saffron-soft);
                    --cp-danger: var(--c-rose);
                    --cp-danger-soft: var(--c-rose-soft);
                    --cp-success: var(--c-green);
                    --cp-success-soft: var(--c-green-soft);

                    --cp-serif: var(--font-serif);
                    --cp-sans: var(--font-sans);
                    --cp-mono: var(--font-mono);

                    font-family: var(--cp-sans);
                    color: var(--cp-ink);
                    padding: 0 0 40px;
                    min-width: 0;
                }

                @media (prefers-reduced-motion: reduce) {
                    .cp-root * { transition: none !important; }
                }

                /* ── Letterhead ─────────────────────────────────────────── */
                .cp-letterhead {
                    max-width: 1080px;
                    margin: 0 auto 24px;
                    display: flex;
                    align-items: flex-end;
                    justify-content: space-between;
                    gap: 16px 24px;
                    border-bottom: 1px solid var(--cp-line);
                    padding-bottom: 20px;
                }

                .cp-letterhead > div:first-child { min-width: 0; }

                .cp-eyebrow {
                    font-size: .8rem;
                    font-weight: 600;
                    color: var(--cp-accent);
                    margin-bottom: 6px;
                }

                .cp-title {
                    font-family: var(--cp-serif);
                    font-size: clamp(1.6rem, 3vw, 2.1rem);
                    font-weight: 400;
                    line-height: 1.15;
                    letter-spacing: -0.01em;
                    color: var(--cp-ink);
                    margin: 0 0 4px;
                }

                .cp-subtitle {
                    font-size: .9rem;
                    color: var(--cp-ink-soft);
                    margin: 0;
                    max-width: 60ch;
                }

                .cp-seal {
                    flex-shrink: 0;
                    width: 76px;
                    height: 76px;
                    border-radius: 50%;
                    border: 1.5px dashed var(--cp-gold);
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    gap: 2px;
                    background: var(--cp-gold-soft);
                    color: var(--cp-gold);
                }

                .cp-seal--active {
                    border-color: var(--cp-success);
                    background: var(--cp-success-soft);
                    color: var(--cp-success);
                }

                .cp-seal-text {
                    font-size: .72rem;
                    font-weight: 600;
                }

                /* ── Layout: rail + form ─────────────────────────────────── */
                .cp-layout {
                    max-width: 1080px;
                    margin: 0 auto;
                    display: grid;
                    grid-template-columns: 210px minmax(0, 1fr);
                    gap: 32px;
                    align-items: start;
                }

                .cp-rail {
                    position: sticky;
                    top: calc(var(--topbar-h) + 16px);
                    display: flex;
                    flex-direction: column;
                    gap: 2px;
                }

                .cp-rail a {
                    display: flex;
                    align-items: baseline;
                    gap: 10px;
                    padding: 9px 12px;
                    border-radius: var(--r-sm);
                    text-decoration: none;
                    color: var(--cp-ink-soft);
                    font-size: .88rem;
                    font-weight: 500;
                    transition: background-color 0.15s var(--ease), color 0.15s var(--ease);
                }

                .cp-rail a:hover {
                    background: var(--c-hover);
                    color: var(--cp-ink);
                }

                .cp-rail a.cp-rail-active {
                    color: var(--cp-accent);
                    background: var(--cp-accent-soft);
                    font-weight: 600;
                }

                .cp-rail-num {
                    font-size: .75rem;
                    font-variant-numeric: tabular-nums;
                    color: var(--c-ink-3);
                }

                .cp-rail a.cp-rail-active .cp-rail-num { color: inherit; }

                /* ── Form panel ──────────────────────────────────────────── */
                .cp-panel {
                    background: var(--cp-panel);
                    border: 1px solid var(--cp-line);
                    border-radius: var(--r-lg);
                    padding: 4px clamp(18px, 3vw, 28px) clamp(18px, 3vw, 28px);
                    min-width: 0;
                }

                .cp-clause {
                    padding-top: 24px;
                    padding-bottom: 4px;
                    scroll-margin-top: calc(var(--topbar-h) + 16px);
                }

                .cp-clause + .cp-clause {
                    border-top: 1px solid var(--cp-line);
                    margin-top: 20px;
                }

                .cp-clause-heading {
                    display: flex;
                    align-items: baseline;
                    gap: 10px;
                    margin: 0 0 16px;
                }

                .cp-clause-heading .cp-rail-num { color: var(--cp-accent); }

                .cp-clause-heading h3 {
                    font-family: var(--cp-sans);
                    font-size: 1.05rem;
                    font-weight: 600;
                    color: var(--cp-ink);
                    margin: 0;
                }

                .cp-fields {
                    display: grid;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 16px 20px;
                }

                .cp-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }

                .cp-field label {
                    font-size: .8rem;
                    font-weight: 600;
                    color: var(--cp-ink-soft);
                }

                .cp-req { color: var(--cp-danger); margin-left: 3px; }

                .cp-field input,
                .cp-field select {
                    width: 100%;
                    min-width: 0;
                    height: 42px;
                    font-family: var(--cp-sans);
                    font-size: .92rem;
                    padding: 0 12px;
                    border: 1px solid var(--cp-line);
                    border-radius: var(--r-sm);
                    background-color: var(--cp-panel);
                    color: var(--cp-ink);
                    outline: none;
                    transition: border-color 0.15s var(--ease), box-shadow 0.15s var(--ease);
                }

                .cp-field input:hover,
                .cp-field select:hover { border-color: var(--c-line-strong); }

                .cp-field input::placeholder { color: var(--c-ink-3); }

                .cp-field--code input { font-variant-numeric: tabular-nums; letter-spacing: 0.02em; }

                .cp-field input:focus,
                .cp-field select:focus {
                    border-color: var(--cp-accent);
                    box-shadow: 0 0 0 3px var(--c-jade-ring);
                }

                .cp-field input.cp-input-error { border-color: var(--cp-danger); }
                .cp-field input.cp-input-error:focus {
                    box-shadow: 0 0 0 3px color-mix(in srgb, var(--cp-danger) 22%, transparent);
                }

                .cp-error { color: var(--cp-danger); font-size: .78rem; font-weight: 500; }

                /* ── Logo dropzone ───────────────────────────────────────── */
                .cp-logo-row {
                    display: flex;
                    align-items: center;
                    flex-wrap: wrap;
                    gap: 16px 20px;
                    margin-bottom: 20px;
                }

                .cp-dropzone {
                    width: 88px;
                    height: 88px;
                    border-radius: var(--r-md);
                    border: 1.5px dashed var(--c-line-strong);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    overflow: hidden;
                    flex-shrink: 0;
                    background: var(--cp-canvas);
                    color: var(--cp-ink-soft);
                    cursor: pointer;
                    transition: border-color 0.15s var(--ease), background-color 0.15s var(--ease);
                }

                .cp-dropzone:hover,
                .cp-dropzone--drag {
                    border-color: var(--cp-accent);
                    background: var(--cp-accent-soft);
                    color: var(--cp-accent);
                }

                .cp-dropzone:focus-visible { outline: 2px solid var(--cp-accent); outline-offset: 2px; }

                .cp-dropzone img { width: 100%; height: 100%; object-fit: cover; }

                .cp-dropzone input { display: none; }

                .cp-logo-copy { font-size: .82rem; color: var(--cp-ink-soft); line-height: 1.5; min-width: 0; flex: 1 1 200px; }
                .cp-logo-copy strong { color: var(--cp-ink); font-weight: 600; }

                /* ── Status switch ───────────────────────────────────────── */
                .cp-switch-row { display: flex; align-items: center; gap: 10px; margin-top: 4px; }

                .cp-switch-row label {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    font-size: .9rem;
                    font-weight: 500;
                    color: var(--cp-ink);
                    cursor: pointer;
                }

                .cp-switch-row input[type="checkbox"] {
                    appearance: none;
                    -webkit-appearance: none;
                    position: relative;
                    width: 18px;
                    height: 18px;
                    margin: 0;
                    border: 1.5px solid var(--c-line-strong);
                    border-radius: var(--r-xs);
                    background: var(--cp-panel);
                    cursor: pointer;
                }

                .cp-switch-row input[type="checkbox"]:checked {
                    background: var(--cp-accent);
                    border-color: var(--cp-accent);
                }

                .cp-switch-row input[type="checkbox"]:checked::after {
                    content: "";
                    position: absolute;
                    left: 5px;
                    top: 1.5px;
                    width: 5px;
                    height: 10px;
                    border: solid var(--c-on-accent);
                    border-width: 0 2px 2px 0;
                    transform: rotate(45deg);
                }

                .cp-switch-row input[type="checkbox"]:focus-visible {
                    outline: none;
                    box-shadow: 0 0 0 3px var(--c-jade-ring);
                }

                /* ── Actions ─────────────────────────────────────────────── */
                .cp-actions {
                    display: flex;
                    flex-wrap: wrap;
                    justify-content: flex-end;
                    gap: 10px;
                    margin-top: 24px;
                    padding-top: 18px;
                    border-top: 1px solid var(--cp-line);
                }

                .cp-btn {
                    font-family: var(--cp-sans);
                    font-size: .9rem;
                    font-weight: 600;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 8px;
                    min-height: 42px;
                    padding: 10px 18px;
                    border-radius: var(--r-sm);
                    border: 1px solid transparent;
                    cursor: pointer;
                    transition: background-color 0.15s var(--ease), border-color 0.15s var(--ease);
                }

                .cp-btn:focus-visible { outline: 2px solid var(--cp-accent); outline-offset: 2px; }

                .cp-btn--ghost {
                    background: transparent;
                    border-color: var(--c-line-strong);
                    color: var(--cp-ink);
                }

                .cp-btn--ghost:hover { background: var(--c-hover); }

                .cp-btn--primary {
                    background: var(--cp-accent);
                    border-color: var(--cp-accent);
                    color: var(--c-on-accent);
                }

                .cp-btn--primary:hover:not(:disabled) {
                    background: var(--c-jade-strong);
                    border-color: var(--c-jade-strong);
                }

                .cp-btn:disabled { opacity: 0.6; cursor: not-allowed; }

                .cp-spin { animation: cp-spin 0.8s linear infinite; }

                @keyframes cp-spin { to { transform: rotate(360deg); } }

                @media (prefers-reduced-motion: reduce) {
                    .cp-root .cp-spin { animation: cp-spin 1.6s linear infinite !important; }
                }

                /* ── Loading / toast ─────────────────────────────────────── */
                .cp-loading {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    justify-content: center;
                    padding: 80px 0;
                    color: var(--cp-ink-soft);
                    font-size: .9rem;
                }

                .cp-toast {
                    position: fixed;
                    top: calc(var(--topbar-h) + 12px);
                    right: 16px;
                    z-index: 1000;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    max-width: min(420px, calc(100vw - 32px));
                    padding: 12px 14px;
                    border-radius: var(--r-md);
                    border: 1px solid var(--cp-line);
                    background: var(--cp-panel);
                    color: var(--cp-ink);
                    font-size: .88rem;
                    box-shadow: var(--shadow-float);
                }

                .cp-toast--success > svg { color: var(--cp-success); flex-shrink: 0; }
                .cp-toast--error { border-color: color-mix(in srgb, var(--cp-danger) 35%, var(--cp-line)); }
                .cp-toast--error > svg { color: var(--cp-danger); flex-shrink: 0; }
                .cp-toast button {
                    display: inline-flex; align-items: center; justify-content: center;
                    width: 24px; height: 24px; padding: 0; margin-left: 4px;
                    background: none; border: none; border-radius: var(--r-xs);
                    color: var(--c-ink-3); cursor: pointer;
                }
                .cp-toast button:hover { background: var(--c-hover); color: var(--cp-ink); }

                /* ── History (kept hidden by parent, styled for later use) ─ */
                .cp-history { max-width: 1080px; margin: 32px auto 0; overflow-x: auto; }
                .cp-history h2 { font-size: 1.05rem; font-weight: 600; margin: 0 0 12px; }
                .cp-history table {
                    width: 100%; min-width: 640px; border-collapse: collapse; font-size: .88rem;
                    background: var(--cp-panel); border: 1px solid var(--cp-line);
                }
                .cp-history th {
                    text-align: left; background: var(--c-sunken); color: var(--cp-ink-soft);
                    font-size: .78rem; font-weight: 600; padding: 10px 14px;
                    border-bottom: 1px solid var(--cp-line);
                }
                .cp-history td {
                    padding: 11px 14px; border-bottom: 1px solid var(--cp-line);
                    font-variant-numeric: tabular-nums;
                }
                .cp-history tbody tr:hover { background: var(--c-hover); }
                .cp-pagination { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; justify-content: flex-end; margin-top: 12px; font-size: .82rem; color: var(--cp-ink-soft); }
                .cp-pagination button {
                    display: inline-flex; align-items: center; gap: 4px;
                    padding: 6px 12px; border-radius: var(--r-sm); border: 1px solid var(--c-line-strong);
                    background: transparent; color: var(--cp-ink); cursor: pointer; font-size: .82rem; font-weight: 600;
                }
                .cp-pagination button:hover:not(:disabled) { background: var(--c-hover); }
                .cp-pagination button:disabled { opacity: 0.5; cursor: not-allowed; }

                @media (max-width: 860px) {
                    .cp-layout { grid-template-columns: minmax(0, 1fr); gap: 16px; }
                    .cp-rail {
                        position: static;
                        flex-direction: row;
                        overflow-x: auto;
                        gap: 6px;
                        padding-bottom: 4px;
                    }
                    .cp-rail a { flex-shrink: 0; white-space: nowrap; }
                }

                @media (max-width: 640px) {
                    .cp-fields { grid-template-columns: minmax(0, 1fr); }
                    .cp-letterhead { flex-direction: column; align-items: flex-start; }
                    .cp-actions > .cp-btn { flex: 1 1 140px; }
                    .cp-toast { left: 16px; right: 16px; max-width: none; }
                }

            `}</style>

            {

                toast &&
                <Toast
                    type={toast.type}
                    message={toast.message}
                    onClose={() => setToast(null)}
                />

            }

            <div className="cp-letterhead">

                <div>

                    <div className="cp-eyebrow">Organization Setup · Company Dossier</div>

                    <h1 className="cp-title">Company Profile</h1>

                    <p className="cp-subtitle">

                        {

                            mode === "update"

                                ? "The record of legal, registration, and HR configuration on file for your organization."

                                : "Enter your organization's legal and registration details to open the profile."

                        }

                    </p>

                </div>

                <div
                    className={`cp-seal ${form.IsActive && mode === "update" ? "cp-seal--active" : ""}`}
                    title={mode === "update" ? (form.IsActive ? "Active" : "Inactive") : "Awaiting first save"}
                >
                    <ShieldCheck size={18} />
                    <span className="cp-seal-text">
                        {mode === "update" ? (form.IsActive ? "Active" : "Inactive") : "Setup"}
                    </span>
                </div>

            </div>

            <div className="cp-layout">

                <nav className="cp-rail" aria-label="Company profile sections">

                    {

                        SECTIONS.map(s => (

                            <a
                                key={s.id}
                                href={`#${s.id}`}
                                onClick={scrollToSection(s.id)}
                                className={activeSection === s.id ? "cp-rail-active" : ""}
                            >
                                <span className="cp-rail-num">{s.num}</span>
                                {s.label}
                            </a>

                        ))

                    }

                </nav>

                <form onSubmit={save} className="cp-panel">

                    {/* Section 1: Basic Information */}
                    <section
                        id="clause-basic"
                        className="cp-clause"
                        ref={(el) => (sectionRefs.current["clause-basic"] = el)}
                    >

                        <div className="cp-clause-heading">
                            <span className="cp-rail-num">01</span>
                            <h3>Basic Information</h3>
                        </div>

                        <div className="cp-logo-row">

                            <label
                                className={`cp-dropzone ${dragOver ? "cp-dropzone--drag" : ""}`}
                                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                                onDragLeave={() => setDragOver(false)}
                                onDrop={onLogoDrop}
                            >

                                {

                                    logoPreview
                                        ? <img src={logoPreview} alt="Company logo" />
                                        : <ImagePlus size={22} />

                                }

                                <input type="file" accept="image/*" onChange={onLogoSelect} />

                            </label>

                            <div className="cp-logo-copy">
                                <strong>Company logo</strong><br />
                                Drag an image here or click to browse.
                                {uploadingLogo && <><br />Uploading…</>}
                            </div>

                        </div>

                        <div className="cp-fields">

                            <Field label="Company Code" required error={errors.CompanyCode} hint="A short code, up to 20 characters. Example: ORI">
                                <div className="cp-field--code">
                                    <input
                                        value={form.CompanyCode || ""}
                                        maxLength={LIMITS.CompanyCode}
                                        onChange={change("CompanyCode")}
                                        className={errors.CompanyCode ? "cp-input-error" : ""}
                                    />
                                </div>
                            </Field>

                            <Field label="Legal Company Name" required error={errors.LegalCompanyName}>
                                <input
                                    value={form.LegalCompanyName || ""}
                                    maxLength={LIMITS.LegalCompanyName}
                                    onChange={change("LegalCompanyName")}
                                    className={errors.LegalCompanyName ? "cp-input-error" : ""}
                                />
                            </Field>

                            <Field label="Display Name" required error={errors.DisplayName}>
                                <input
                                    value={form.DisplayName || ""}
                                    maxLength={LIMITS.DisplayName}
                                    onChange={change("DisplayName")}
                                    className={errors.DisplayName ? "cp-input-error" : ""}
                                />
                            </Field>

                            <Field label="Email" required error={errors.Email}>
                                <input
                                    value={form.Email || ""}
                                    maxLength={LIMITS.Email}
                                    onChange={change("Email")}
                                    className={errors.Email ? "cp-input-error" : ""}
                                />
                            </Field>

                            <Field label="Phone" required error={errors.Phone}>
                                <input
                                    value={form.Phone || ""}
                                    maxLength={LIMITS.Phone}
                                    onChange={change("Phone")}
                                    className={errors.Phone ? "cp-input-error" : ""}
                                />
                            </Field>

                            <Field label="Website" error={errors.Website}>
                                <input
                                    value={form.Website || ""}
                                    maxLength={LIMITS.Website}
                                    onChange={change("Website")}
                                    className={errors.Website ? "cp-input-error" : ""}
                                />
                            </Field>

                        </div>

                    </section>

                    {/* Section 2: Registration Details */}
                    <section
                        id="clause-registration"
                        className="cp-clause"
                        ref={(el) => (sectionRefs.current["clause-registration"] = el)}
                    >

                        <div className="cp-clause-heading">
                            <span className="cp-rail-num">02</span>
                            <h3>Registration Details</h3>
                        </div>

                        <div className="cp-fields">

                            {

                                [
                                    ["GstNumber", "GST Number"],
                                    ["Pan", "PAN"],
                                    ["Tan", "TAN"],
                                    ["Cin", "CIN"],
                                    ["PfNumber", "PF Number"],
                                    ["EsiNumber", "ESI Number"]
                                ].map(([field, label]) => (

                                    <Field key={field} label={label} error={errors[field]}>
                                        <div className="cp-field--code">
                                            <input
                                                value={form[field] || ""}
                                                maxLength={LIMITS[field]}
                                                onChange={change(field)}
                                                className={errors[field] ? "cp-input-error" : ""}
                                            />
                                        </div>
                                    </Field>

                                ))

                            }

                        </div>

                    </section>

                    {/* Section 3: Address */}
                    <section
                        id="clause-address"
                        className="cp-clause"
                        ref={(el) => (sectionRefs.current["clause-address"] = el)}
                    >

                        <div className="cp-clause-heading">
                            <span className="cp-rail-num">03</span>
                            <h3>Address</h3>
                        </div>

                        <div className="cp-fields">

                            {

                                [
                                    ["RegisteredAddress", "Registered Address"],
                                    ["CorporateAddress", "Corporate Address"],
                                    ["Country", "Country"],
                                    ["State", "State"],
                                    ["City", "City"],
                                    ["PinCode", "PIN Code"]
                                ].map(([field, label]) => (

                                    <Field key={field} label={label} error={errors[field]}>
                                        <input
                                            value={form[field] || ""}
                                            maxLength={LIMITS[field]}
                                            className={errors[field] ? "cp-input-error" : ""}
                                            onChange={change(field)}
                                        />
                                    </Field>

                                ))

                            }

                        </div>

                    </section>

                    {/* Section 4: HR Settings */}
                    <section
                        id="clause-settings"
                        className="cp-clause"
                        ref={(el) => (sectionRefs.current["clause-settings"] = el)}
                    >

                        <div className="cp-clause-heading">
                            <span className="cp-rail-num">04</span>
                            <h3>HR Settings</h3>
                        </div>

                        <div className="cp-fields">

                            <Field label="Time Zone">
                                <select value={form.TimeZone} onChange={change("TimeZone")}>
                                    <option value="(UTC +05:30) India">(UTC +05:30) India</option>
                                    <option value="(UTC +00:00) London">(UTC +00:00) London</option>
                                    <option value="(UTC -05:00) New York">(UTC -05:00) New York</option>
                                    <option value="(UTC +08:00) Singapore">(UTC +08:00) Singapore</option>
                                </select>
                            </Field>

                            <Field label="Currency">
                                <select value={form.Currency} onChange={change("Currency")}>
                                    <option value="INR">INR</option>
                                    <option value="USD">USD</option>
                                    <option value="EUR">EUR</option>
                                    <option value="GBP">GBP</option>
                                </select>
                            </Field>

                            <Field label="Date Format">
                                <select value={form.DateFormat} onChange={change("DateFormat")}>
                                    <option value="dd/MM/yyyy">dd/MM/yyyy</option>
                                    <option value="MM/dd/yyyy">MM/dd/yyyy</option>
                                    <option value="yyyy-MM-dd">yyyy-MM-dd</option>
                                </select>
                            </Field>

                            <Field label="Financial Year Start">
                                <div className="cp-field--code">
                                    <input
                                        placeholder="01-Apr"
                                        value={form.FinancialYearStart || ""}
                                        onChange={change("FinancialYearStart")}
                                    />
                                </div>
                            </Field>

                        </div>

                    </section>

                    {/* Section 5: Status */}
                    <section
                        id="clause-status"
                        className="cp-clause"
                        ref={(el) => (sectionRefs.current["clause-status"] = el)}
                    >

                        <div className="cp-clause-heading">
                            <span className="cp-rail-num">05</span>
                            <h3>Status</h3>
                        </div>

                        <div className="cp-switch-row">

                            <label>
                                <input
                                    type="checkbox"
                                    checked={form.IsActive}
                                    onChange={change("IsActive")}
                                />
                                Active
                            </label>

                        </div>

                        <div className="cp-actions">

                            <button type="button" className="cp-btn cp-btn--ghost" onClick={reset}>
                                <RotateCcw size={14} />
                                Reset
                            </button>

                            <button type="submit" className="cp-btn cp-btn--primary" disabled={loading}>

                                {

                                    loading
                                        ? <Loader2 className="cp-spin" size={14} />
                                        : <Save size={14} />

                                }

                                {mode === "update" ? "Update" : "Save"}

                            </button>

                        </div>

                    </section>

                </form>

            </div>

            {

                mode === "update" &&

                <div className="cp-history" hidden>

                    <h2>Recent Changes</h2>

                    {

                        historyLoading

                            ?
                            <div className="cp-loading">
                                <Loader2 className="cp-spin" size={18} />
                                Loading history…
                            </div>

                            :

                            <>

                                <table>

                                    <thead>
                                        <tr>
                                            <th>Date</th>
                                            <th>Changed By</th>
                                            <th>Field</th>
                                            <th>Old Value</th>
                                            <th>New Value</th>
                                        </tr>
                                    </thead>

                                    <tbody>

                                        {

                                            history.length === 0

                                                ?
                                                <tr>
                                                    <td colSpan={5}>No changes recorded yet</td>
                                                </tr>

                                                :

                                                history.map((h, i) => (

                                                    <tr key={h.id ?? i}>
                                                        <td>{h.changedAt ?? h.ChangedAt ?? "-"}</td>
                                                        <td>{h.changedBy ?? h.ChangedBy ?? "-"}</td>
                                                        <td>{h.fieldName ?? h.FieldName ?? "-"}</td>
                                                        <td>{h.oldValue ?? h.OldValue ?? "-"}</td>
                                                        <td>{h.newValue ?? h.NewValue ?? "-"}</td>
                                                    </tr>

                                                ))

                                        }

                                    </tbody>

                                </table>

                                <div className="cp-pagination">

                                    <button
                                        type="button"
                                        disabled={historyPage <= 1}
                                        onClick={() => setHistoryPage(p => Math.max(1, p - 1))}
                                    >
                                        <ChevronLeft size={14} />
                                        Prev
                                    </button>

                                    <span>Page {historyPage} of {historyTotalPages}</span>

                                    <button
                                        type="button"
                                        disabled={historyPage >= historyTotalPages}
                                        onClick={() => setHistoryPage(p => Math.min(historyTotalPages, p + 1))}
                                    >
                                        Next
                                        <ChevronRight size={14} />
                                    </button>

                                </div>

                            </>

                    }

                </div>

            }

        </div>

    );

}