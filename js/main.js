const galleryContainer = document.getElementById("galleryContainer");
const fullscreenBtn = document.getElementById("fullscreenBtn");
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

    // Hero-Bild nutzt die komprimierte Version, damit kein riesiges Originalbild beim Start geladen wird
    if (images.length > 0) {
        document.getElementById("hero").style.backgroundImage =
            `url("${getThumbnail(images[0].image)}")`;
    }

    const fragment = document.createDocumentFragment();

    images.forEach((image, index) => {
        const card = document.createElement("div");
        card.className = "card";

        // Erste 4 Bilder direkt laden (eager), alle darunter erst beim Scrollen (lazy)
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

        // Schritt 4: Vollbild sanft im Hintergrund vorladen, sobald der Mauszeiger über der Karte liegt
        card.addEventListener("pointerenter", () => {
            preloadFullImage(image.image);
        }, { once: true });

        card.addEventListener("click", () => {
            const requestId = ++currentLightboxRequestId;

            lightbox.style.display = "flex";
            document.body.style.overflow = "hidden";

            // Sofort das bereits geladene Vorschaubild anzeigen (kein weißes/leeres Warten)
            lightboxImage.src = getThumbnail(image.image);

            title.textContent = image.title;
            date.textContent = image.date;
            locationField.textContent = image.location;
            telescope.textContent = image.telescope;
            camera.textContent = image.camera;
            exposure.textContent = image.exposure;
            description.textContent = image.description;

            // Hochauflösendes Original im Hintergrund laden und nahtlos austauschen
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
    lightbox.style.display = "none";
    lightbox.classList.remove("mobile-fullscreen");
    document.body.style.overflow = "auto";
    document.body.style.touchAction = "auto";
};

lightbox.onclick = (event) => {
    if (event.target === lightbox) {
        currentLightboxRequestId++;
        lightbox.style.display = "none";
        lightbox.classList.remove("mobile-fullscreen");
        document.body.style.overflow = "auto";
        document.documentElement.style.overflow = "auto";
    }
};

fullscreenBtn.addEventListener("click", async (event) => {
    event.stopPropagation();

    // Handy
    if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        lightbox.classList.toggle("mobile-fullscreen");
        return;
    }

    // PC
    if (!document.fullscreenElement) {
        await lightboxImage.requestFullscreen();
    } else {
        await document.exitFullscreen();
    }
});
