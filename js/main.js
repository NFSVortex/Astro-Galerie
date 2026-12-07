const galleryContainer = document.getElementById("galleryContainer");
const fullscreenBtn = document.getElementById("fullscreenBtn");
const exitFullscreenBtn = document.getElementById("exitFullscreenBtn");
const lightbox = document.getElementById("lightbox");
const lightboxImage = document.getElementById("lightbox-image");

const title = document.getElementById("title");
const date = document.getElementById("date");
const locationField = document.getElementById("location");
const telescope = document.getElementById("telescope");
const camera = document.getElementById("camera");
const exposure = document.getElementById("exposure");
const description = document.getElementById("description");

const close = document.getElementById("close");

let currentLightboxRequestId = 0;
const preloadedFullImages = new Set();

/* ================= FINGER-ZOOM & VERSCHIEBEN (PINCH-TO-ZOOM) ================= */

const MIN_SCALE = 1;
const MAX_SCALE = 5;

let scale = 1;
let translateX = 0;
let translateY = 0;

let isPinching = false;
let isPanning = false;
let initialPinchDistance = 0;
let initialPinchScale = 1;
let pinchCenterX = 0;
let pinchCenterY = 0;
let panStartX = 0;
let panStartY = 0;
let lastTapTime = 0;

function isMobileDevice() {
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth <= 900;
}

function exitMobileFullscreen() {
    lightbox.classList.remove("mobile-fullscreen");
    if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
    } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
    }
}

function clampPan() {
    if (scale <= 1) {
        scale = 1;
        translateX = 0;
        translateY = 0;
        return;
    }

    const rect = lightboxImage.getBoundingClientRect();
    const maxOffsetX = Math.max(0, (rect.width - lightboxImage.clientWidth) / 2 + (scale - 1) * 120);
    const maxOffsetY = Math.max(0, (rect.height - lightboxImage.clientHeight) / 2 + (scale - 1) * 120);

    translateX = Math.min(maxOffsetX, Math.max(-maxOffsetX, translateX));
    translateY = Math.min(maxOffsetY, Math.max(-maxOffsetY, translateY));
}

function applyImageTransform(animate = false) {
    clampPan();
    lightboxImage.style.transition = animate ? "transform 0.2s ease-out" : "none";
    lightboxImage.style.transform = `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`;
}

function resetImageZoom(animate = false) {
    scale = 1;
    translateX = 0;
    translateY = 0;
    isPinching = false;
    isPanning = false;
    applyImageTransform(animate);
}

function getTouchDistance(touchA, touchB) {
    const dx = touchA.clientX - touchB.clientX;
    const dy = touchA.clientY - touchB.clientY;
    return Math.hypot(dx, dy);
}

function getTouchMidpoint(touchA, touchB) {
    return {
        x: (touchA.clientX + touchB.clientX) / 2,
        y: (touchA.clientY + touchB.clientY) / 2
    };
}

lightboxImage.addEventListener("touchstart", (event) => {
    if (event.touches.length === 2) {
        event.preventDefault();
        isPinching = true;
        isPanning = false;
        initialPinchDistance = getTouchDistance(event.touches[0], event.touches[1]);
        initialPinchScale = scale;
        const mid = getTouchMidpoint(event.touches[0], event.touches[1]);
        pinchCenterX = mid.x;
        pinchCenterY = mid.y;
    } else if (event.touches.length === 1) {
        const now = Date.now();
        if (now - lastTapTime < 280) {
            event.preventDefault();
            if (scale > 1) {
                resetImageZoom(true);
            } else {
                scale = 2.5;
                applyImageTransform(true);
            }
            lastTapTime = 0;
            return;
        }
        lastTapTime = now;

        if (scale > 1) {
            event.preventDefault();
            isPanning = true;
            panStartX = event.touches[0].clientX - translateX;
            panStartY = event.touches[0].clientY - translateY;
        }
    }
}, { passive: false });

lightboxImage.addEventListener("touchmove", (event) => {
    if (isPinching && event.touches.length === 2) {
        event.preventDefault();
        const currentDistance = getTouchDistance(event.touches[0], event.touches[1]);
        if (initialPinchDistance > 0) {
            const nextScale = initialPinchScale * (currentDistance / initialPinchDistance);
            scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, nextScale));

            const mid = getTouchMidpoint(event.touches[0], event.touches[1]);
            translateX += (mid.x - pinchCenterX) * 0.6;
            translateY += (mid.y - pinchCenterY) * 0.6;
            pinchCenterX = mid.x;
            pinchCenterY = mid.y;

            applyImageTransform(false);
        }
    } else if (isPanning && event.touches.length === 1 && scale > 1) {
        event.preventDefault();
        translateX = event.touches[0].clientX - panStartX;
        translateY = event.touches[0].clientY - panStartY;
        applyImageTransform(false);
    }
}, { passive: false });

lightboxImage.addEventListener("touchend", (event) => {
    if (event.touches.length < 2) {
        isPinching = false;
    }
    if (event.touches.length === 0) {
        isPanning = false;
        if (scale <= 1.05) {
            resetImageZoom(true);
        } else {
            clampPan();
            applyImageTransform(true);
        }
    }
});

/* ================= GALERIE & LIGHTBOX ================= */

function getThumbnail(path) {
    const fileName = path.split("/").pop();
    return `images/compressed/${fileName}`;
}

function preloadFullImage(src) {
    if (preloadedFullImages.has(src)) return;
    preloadedFullImages.add(src);
    const img = new Image();
    img.decoding = "async";
    img.src = src;
}

async function loadGallery() {
    const response = await fetch("data/gallery.json");
    const images = await response.json();

    if (images.length > 0) {
        document.getElementById("hero").style.backgroundImage =
            `url("${getThumbnail(images[0].image)}")`;
    }

    const fragment = document.createDocumentFragment();

    images.forEach((image, index) => {
        const card = document.createElement("div");
        card.className = "card";

        const loadingMode = index < 4 ? "eager" : "lazy";
        const fetchPriority = index < 4 ? 'fetchpriority="high"' : "";

        card.innerHTML = `
            <img
                src="${getThumbnail(image.image)}"
                alt="${image.title}"
                width="600"
                height="260"
                loading="${loadingMode}"
                ${fetchPriority}
                decoding="async">
            <h3>${image.title}</h3>
        `;

        card.addEventListener("pointerenter", () => {
            preloadFullImage(image.image);
        }, { once: true });

        card.addEventListener("click", () => {
            const requestId = ++currentLightboxRequestId;

            resetImageZoom(false);
            lightbox.style.display = "flex";
            lightbox.classList.remove("mobile-fullscreen");
            document.body.style.overflow = "hidden";

            lightboxImage.src = getThumbnail(image.image);

            title.textContent = image.title;
            date.textContent = image.date;
            locationField.textContent = image.location;
            telescope.textContent = image.telescope;
            camera.textContent = image.camera;
            exposure.textContent = image.exposure;
            description.textContent = image.description;

            const fullImage = new Image();
            fullImage.onload = () => {
                preloadedFullImages.add(image.image);
                if (requestId === currentLightboxRequestId) {
                    lightboxImage.src = fullImage.src;
                }
            };
            fullImage.src = image.image;
        });

        fragment.appendChild(card);
    });

    galleryContainer.appendChild(fragment);
}

loadGallery();

close.onclick = () => {
    currentLightboxRequestId++;
    resetImageZoom(false);
    exitMobileFullscreen();
    lightbox.style.display = "none";
    document.body.style.overflow = "auto";
    document.body.style.touchAction = "auto";
};

lightbox.onclick = (event) => {
    if (event.target === lightbox) {
        currentLightboxRequestId++;
        resetImageZoom(false);
        exitMobileFullscreen();
        lightbox.style.display = "none";
        document.body.style.overflow = "auto";
        document.documentElement.style.overflow = "auto";
    }
};

fullscreenBtn.addEventListener("click", async (event) => {
    event.stopPropagation();

    if (isMobileDevice()) {
        const entering = !lightbox.classList.contains("mobile-fullscreen");
        if (entering) {
            lightbox.classList.add("mobile-fullscreen");
            if (lightbox.requestFullscreen) {
                lightbox.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
            } else if (lightbox.webkitRequestFullscreen) {
                lightbox.webkitRequestFullscreen();
            }
        } else {
            resetImageZoom(false);
            exitMobileFullscreen();
        }
        return;
    }

    if (!document.fullscreenElement) {
        await lightboxImage.requestFullscreen();
    } else {
        await document.exitFullscreen();
    }
});

if (exitFullscreenBtn) {
    exitFullscreenBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        resetImageZoom(false);
        exitMobileFullscreen();
    });
}

document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement && isMobileDevice() && lightbox.classList.contains("mobile-fullscreen")) {
        lightbox.classList.remove("mobile-fullscreen");
    }
});