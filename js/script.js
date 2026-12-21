const supportsPointerTilt = window.matchMedia(
    "(hover: hover) and (pointer: fine)"
).matches;
const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
).matches;

if (supportsPointerTilt && !prefersReducedMotion) {
    document.querySelectorAll(".realisation-card[data-tilt]").forEach((card) => {
        card.addEventListener("pointermove", (event) => {
            if (event.pointerType !== "mouse") {
                return;
            }

            const bounds = card.getBoundingClientRect();
            const horizontalPosition = (event.clientX - bounds.left) / bounds.width;
            const verticalPosition = (event.clientY - bounds.top) / bounds.height;

            card.style.setProperty(
                "--tilt-x",
                `${(0.5 - verticalPosition) * 8}deg`
            );
            card.style.setProperty(
                "--tilt-y",
                `${(horizontalPosition - 0.5) * 8}deg`
            );
        });

        card.addEventListener("pointerleave", () => {
            card.style.setProperty("--tilt-x", "0deg");
            card.style.setProperty("--tilt-y", "0deg");
        });
    });
}