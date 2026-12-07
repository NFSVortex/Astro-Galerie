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

function isMobileDevice() {
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth <= 900;
}

function exitMobileFullscreen() {
    lightbox.classList.remove("mobile-fullscreen");
    if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
    }
}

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
    exitMobileFullscreen();
    lightbox.style.display = "none";
    document.body.style.overflow = "auto";
    document.body.style.touchAction = "auto";
};

lightbox.onclick = (event) => {
    if (event.target === lightbox) {
        currentLightboxRequestId++;
        exitMobileFullscreen();
        lightbox.style.display = "none";
        document.body.style.overflow = "auto";
        document.documentElement.style.overflow = "auto";
    }
};

fullscreenBtn.addEventListener("click", async (event) => {
    event.stopPropagation();

    if (isMobileDevice()) {
        lightbox.classList.toggle("mobile-fullscreen");
        if (lightbox.classList.contains("mobile-fullscreen")) {
            window.scrollTo(0, 1);
            if (lightbox.requestFullscreen) {
                lightbox.requestFullscreen().catch(() => {});
            }
        } else {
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
        exitMobileFullscreen();
    });
}
