import { useEffect, useState } from "react";

export default function useToast(duration = 3200) {
    const [toast, setToast] = useState(null);

    useEffect(() => {
        if (!toast) return;
        const t = setTimeout(() => setToast(null), duration);
        return () => clearTimeout(t);
    }, [toast, duration]);

    return [toast, setToast];
}
