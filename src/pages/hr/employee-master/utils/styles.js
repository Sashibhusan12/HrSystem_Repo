import { T } from "../constants/theme";

export const inputStyle = (error) => ({
    width: "100%",
    boxSizing: "border-box",
    padding: "9px 11px",
    fontSize: 13.5,
    borderRadius: 6,
    border: `1px solid ${error ? T.danger : T.line}`,
    background: T.card,
    color: T.ink,
    fontFamily: "var(--font-sans)",
    outline: "none"
});
