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


function Field({ label, required, error, children }) {

    return (

        <div className="cp-field">

            <label>
                {label}
                {required && <span className="cp-req">*</span>}
            </label>

            {children}

            {error && <small className="cp-error">{error}</small>}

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

                    ...normalizeTenant(tenantRes.data)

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

                .cp-root {
                    --cp-ink: #14162B;
                    --cp-ink-soft: #4A4C63;
                    --cp-canvas: #F4F5F8;
                    --cp-panel: #FFFFFF;
                    --cp-line: #E3E4EC;
                    --cp-accent: #2E2A6B;
                    --cp-accent-soft: #EEECF9;
                    --cp-gold: #A9822F;
                    --cp-gold-soft: #F6EEDB;
                    --cp-danger: #B4402A;
                    --cp-danger-soft: #FBEAE6;
                    --cp-success: #1F7A53;
                    --cp-success-soft: #E7F3ED;

                    --cp-serif: "Fraunces", "Iowan Old Style", Georgia, serif;
                    --cp-sans: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif;
                    --cp-mono: "IBM Plex Mono", "SFMono-Regular", Menlo, monospace;

                    background: var(--cp-canvas);
                    font-family: var(--cp-sans);
                    color: var(--cp-ink);
                    padding: 32px 24px 80px;
                }

                @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap');

                @media (prefers-reduced-motion: reduce) {
                    .cp-root * { transition: none !important; animation: none !important; }
                }

                /* ── Letterhead ─────────────────────────────────────────── */
                .cp-letterhead {
                    max-width: 1080px;
                    margin: 0 auto 28px;
                    display: flex;
                    align-items: flex-end;
                    justify-content: space-between;
                    gap: 24px;
                    border-bottom: 1px solid var(--cp-line);
                    padding-bottom: 24px;
                }

                .cp-eyebrow {
                    font-family: var(--cp-mono);
                    font-size: 11px;
                    letter-spacing: 0.18em;
                    text-transform: uppercase;
                    color: var(--cp-gold);
                    margin-bottom: 10px;
                }

                .cp-title {
                    font-family: var(--cp-serif);
                    font-size: 34px;
                    font-weight: 500;
                    letter-spacing: -0.01em;
                    margin: 0 0 6px;
                }

                .cp-subtitle {
                    font-size: 14px;
                    color: var(--cp-ink-soft);
                    margin: 0;
                }

                .cp-seal {
                    flex-shrink: 0;
                    width: 84px;
                    height: 84px;
                    border-radius: 50%;
                    border: 1.5px dashed var(--cp-gold);
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    gap: 2px;
                    transform: rotate(-6deg);
                    background: var(--cp-gold-soft);
                    color: var(--cp-gold);
                }

                .cp-seal--active {
                    border-color: var(--cp-success);
                    background: var(--cp-success-soft);
                    color: var(--cp-success);
                }

                .cp-seal-text {
                    font-family: var(--cp-mono);
                    font-size: 9.5px;
                    letter-spacing: 0.1em;
                    text-transform: uppercase;
                    font-weight: 500;
                }

                /* ── Layout: rail + form ─────────────────────────────────── */
                .cp-layout {
                    max-width: 1080px;
                    margin: 0 auto;
                    display: grid;
                    grid-template-columns: 220px 1fr;
                    gap: 40px;
                    align-items: start;
                }

                .cp-rail {
                    position: sticky;
                    top: 24px;
                    display: flex;
                    flex-direction: column;
                    gap: 2px;
                }

                .cp-rail a {
                    display: flex;
                    align-items: baseline;
                    gap: 10px;
                    padding: 10px 12px;
                    border-radius: 8px;
                    text-decoration: none;
                    color: var(--cp-ink-soft);
                    font-size: 13.5px;
                    border-left: 2px solid transparent;
                    transition: background 0.15s ease, color 0.15s ease;
                }

                .cp-rail a:hover {
                    background: var(--cp-panel);
                    color: var(--cp-ink);
                }

                .cp-rail a.cp-rail-active {
                    color: var(--cp-accent);
                    background: var(--cp-accent-soft);
                    border-left-color: var(--cp-accent);
                    font-weight: 500;
                }

                .cp-rail-num {
                    font-family: var(--cp-mono);
                    font-size: 11px;
                    opacity: 0.6;
                }

                /* ── Form panel ──────────────────────────────────────────── */
                .cp-panel {
                    background: var(--cp-panel);
                    border: 1px solid var(--cp-line);
                    border-radius: 14px;
                    padding: 8px 32px 32px;
                }

                .cp-clause {
                    padding-top: 32px;
                    scroll-margin-top: 24px;
                }

                .cp-clause + .cp-clause {
                    border-top: 1px solid var(--cp-line);
                }

                .cp-clause-heading {
                    display: flex;
                    align-items: baseline;
                    gap: 10px;
                    margin: 0 0 18px;
                }

                .cp-clause-heading .cp-rail-num {
                    color: var(--cp-gold);
                    opacity: 1;
                }

                .cp-clause-heading h3 {
                    font-family: var(--cp-serif);
                    font-size: 19px;
                    font-weight: 500;
                    margin: 0;
                }

                .cp-fields {
                    display: grid;
                    grid-template-columns: repeat(2, 1fr);
                    gap: 16px 20px;
                }

                .cp-field { display: flex; flex-direction: column; gap: 6px; }

                .cp-field label {
                    font-size: 12.5px;
                    font-weight: 500;
                    color: var(--cp-ink-soft);
                }

                .cp-req { color: var(--cp-danger); margin-left: 3px; }

                .cp-field input,
                .cp-field select {
                    font-family: var(--cp-sans);
                    font-size: 14px;
                    padding: 10px 12px;
                    border: 1px solid var(--cp-line);
                    border-radius: 8px;
                    background: var(--cp-canvas);
                    color: var(--cp-ink);
                    transition: border-color 0.15s ease, background 0.15s ease;
                }

                .cp-field--code input { font-family: var(--cp-mono); letter-spacing: 0.02em; }

                .cp-field input:focus-visible,
                .cp-field select:focus-visible {
                    outline: 2px solid var(--cp-accent);
                    outline-offset: 1px;
                    background: var(--cp-panel);
                    border-color: var(--cp-accent);
                }

                .cp-field input.cp-input-error { border-color: var(--cp-danger); background: var(--cp-danger-soft); }

                .cp-error { color: var(--cp-danger); font-size: 11.5px; }

                /* ── Logo dropzone ───────────────────────────────────────── */
                .cp-logo-row {
                    display: flex;
                    align-items: center;
                    gap: 20px;
                    margin-bottom: 22px;
                }

                .cp-dropzone {
                    width: 96px;
                    height: 96px;
                    border-radius: 12px;
                    border: 1.5px dashed var(--cp-line);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    overflow: hidden;
                    flex-shrink: 0;
                    background: var(--cp-canvas);
                    color: var(--cp-ink-soft);
                    cursor: pointer;
                    transition: border-color 0.15s ease, background 0.15s ease;
                }

                .cp-dropzone:hover,
                .cp-dropzone--drag {
                    border-color: var(--cp-accent);
                    background: var(--cp-accent-soft);
                    color: var(--cp-accent);
                }

                .cp-dropzone img { width: 100%; height: 100%; object-fit: cover; }

                .cp-dropzone input { display: none; }

                .cp-logo-copy { font-size: 12.5px; color: var(--cp-ink-soft); line-height: 1.5; }
                .cp-logo-copy strong { color: var(--cp-ink); font-weight: 500; }

                /* ── Status switch ───────────────────────────────────────── */
                .cp-switch-row { display: flex; align-items: center; gap: 10px; margin-top: 4px; }

                .cp-switch-row label {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    font-size: 13.5px;
                    color: var(--cp-ink-soft);
                    cursor: pointer;
                }

                /* ── Actions ─────────────────────────────────────────────── */
                .cp-actions {
                    display: flex;
                    justify-content: flex-end;
                    gap: 10px;
                    margin-top: 28px;
                    padding-top: 20px;
                    border-top: 1px solid var(--cp-line);
                }

                .cp-btn {
                    font-family: var(--cp-sans);
                    font-size: 13.5px;
                    font-weight: 500;
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    padding: 10px 18px;
                    border-radius: 8px;
                    border: 1px solid transparent;
                    cursor: pointer;
                    transition: transform 0.1s ease, background 0.15s ease, box-shadow 0.15s ease;
                }

                .cp-btn:active { transform: translateY(1px); }

                .cp-btn--ghost {
                    background: var(--cp-panel);
                    border-color: var(--cp-line);
                    color: var(--cp-ink-soft);
                }

                .cp-btn--ghost:hover { border-color: var(--cp-ink-soft); color: var(--cp-ink); }

                .cp-btn--primary {
                    background: var(--cp-accent);
                    color: #fff;
                    box-shadow: 0 1px 2px rgba(20,22,43,0.15);
                }

                .cp-btn--primary:hover { box-shadow: 0 4px 14px rgba(46,42,107,0.28); }

                .cp-btn:disabled { opacity: 0.6; cursor: not-allowed; }

                .cp-spin { animation: cp-spin 0.8s linear infinite; }

                @keyframes cp-spin { to { transform: rotate(360deg); } }

                /* ── Loading / toast ─────────────────────────────────────── */
                .cp-loading {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    justify-content: center;
                    padding: 80px 0;
                    color: var(--cp-ink-soft);
                    font-size: 14px;
                }

                .cp-toast {
                    position: fixed;
                    top: 20px;
                    right: 20px;
                    z-index: 50;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    padding: 12px 14px;
                    border-radius: 10px;
                    font-size: 13.5px;
                    box-shadow: 0 8px 24px rgba(20,22,43,0.15);
                }

                .cp-toast--success { background: var(--cp-success-soft); color: var(--cp-success); }
                .cp-toast--error { background: var(--cp-danger-soft); color: var(--cp-danger); }
                .cp-toast button { background: none; border: none; color: inherit; cursor: pointer; margin-left: 4px; }

                /* ── History (kept hidden by parent, styled for later use) ─ */
                .cp-history { max-width: 1080px; margin: 32px auto 0; }
                .cp-pagination { display: flex; align-items: center; gap: 12px; justify-content: flex-end; margin-top: 12px; font-size: 13px; }
                .cp-pagination button {
                    display: inline-flex; align-items: center; gap: 4px;
                    padding: 6px 10px; border-radius: 6px; border: 1px solid var(--cp-line);
                    background: var(--cp-panel); cursor: pointer; font-size: 12.5px;
                }
                .cp-pagination button:disabled { opacity: 0.5; cursor: not-allowed; }

                @media (max-width: 860px) {
                    .cp-layout { grid-template-columns: 1fr; }
                    .cp-rail {
                        position: static;
                        flex-direction: row;
                        overflow-x: auto;
                        gap: 6px;
                        padding-bottom: 4px;
                    }
                    .cp-rail a { flex-shrink: 0; }
                    .cp-fields { grid-template-columns: 1fr; }
                    .cp-letterhead { flex-direction: column; align-items: flex-start; }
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

                            <Field label="Company Code" required error={errors.CompanyCode}>
                                <div className="cp-field--code">
                                    <input
                                        value={form.CompanyCode || ""}
                                        onChange={change("CompanyCode")}
                                        className={errors.CompanyCode ? "cp-input-error" : ""}
                                    />
                                </div>
                            </Field>

                            <Field label="Legal Company Name" required error={errors.LegalCompanyName}>
                                <input
                                    value={form.LegalCompanyName || ""}
                                    onChange={change("LegalCompanyName")}
                                    className={errors.LegalCompanyName ? "cp-input-error" : ""}
                                />
                            </Field>

                            <Field label="Display Name" required error={errors.DisplayName}>
                                <input
                                    value={form.DisplayName || ""}
                                    onChange={change("DisplayName")}
                                    className={errors.DisplayName ? "cp-input-error" : ""}
                                />
                            </Field>

                            <Field label="Email" required error={errors.Email}>
                                <input
                                    value={form.Email || ""}
                                    onChange={change("Email")}
                                    className={errors.Email ? "cp-input-error" : ""}
                                />
                            </Field>

                            <Field label="Phone" required error={errors.Phone}>
                                <input
                                    value={form.Phone || ""}
                                    onChange={change("Phone")}
                                    className={errors.Phone ? "cp-input-error" : ""}
                                />
                            </Field>

                            <Field label="Website" error={errors.Website}>
                                <input
                                    value={form.Website || ""}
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

                                    <Field key={field} label={label}>
                                        <input
                                            value={form[field] || ""}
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