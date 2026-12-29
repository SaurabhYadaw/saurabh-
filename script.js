const canvas = document.getElementById('scroll-canvas');
const context = canvas.getContext('2d');

const frameCount = 240;
const currentFramePath = index => `frames/frame_${(index + 1).toString().padStart(6, '0')}.png`;

const images = [];
const imageLoadState = new Array(frameCount).fill(false);
let imagesLoaded = 0;

let currentRenderedFrame = -1; // Set to -1 initially so frame 0 forces a draw
let targetFrame = 0;
let currentFrame = 0;

// Set canvas dimensions
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    drawFrame(Math.max(0, currentRenderedFrame)); // Redraw current frame on resize
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Preload images
for (let i = 0; i < frameCount; i++) {
    const img = new Image();
    img.src = currentFramePath(i);
    img.onload = () => {
        imageLoadState[i] = true;
        imagesLoaded++;
        if (i === 0) {
            drawFrame(0);
        }
    };
    images.push(img);
}

// Force reveal animations so text ALWAYS shows up even if images are slow
document.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
        document.querySelectorAll('.reveal-onload').forEach(el => {
            el.classList.add('active');
        });
    }, 100);
    
    setTimeout(() => {
        document.querySelectorAll('.reveal-onload-delay').forEach(el => {
            el.classList.add('active');
        });
    }, 400);
});

function drawFrame(index) {
    if (index < 0 || index >= frameCount || !imageLoadState[index]) return;
    
    currentRenderedFrame = index;
    const img = images[index];
    
    const canvasRatio = canvas.width / canvas.height;
    const imgRatio = img.width / img.height;
    
    let drawWidth, drawHeight, offsetX, offsetY;
    
    if (canvas.width <= 900) {
        // Mobile: place portrait in upper half above headline text
        drawHeight = Math.min(canvas.height * 0.58, (canvas.width * 1.15) / imgRatio);
        drawWidth = drawHeight * imgRatio;
        offsetX = (canvas.width - drawWidth) / 2;
        offsetY = Math.max(70, canvas.height * 0.11);
    } else {
        // Desktop: keep portrait slightly right of center and below the navbar
        if (canvasRatio > imgRatio) {
            drawHeight = canvas.height * 0.92;
            drawWidth = drawHeight * imgRatio;
            offsetX = (canvas.width - drawWidth) * 0.85;
            offsetY = canvas.height - drawHeight;
        } else {
            drawWidth = canvas.width * 0.88;
            drawHeight = drawWidth / imgRatio;
            offsetX = (canvas.width - drawWidth) * 1.1;
            offsetY = canvas.height - drawHeight;
        }
    }
    
    context.fillStyle = '#05070B';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
}

// Parallax Scroll Scrubbing + Top Timeline Progress Bar
function updateScrollProgress() {
    const scrolled = window.scrollY;
    const windowHeight = window.innerHeight;
    
    let progress = scrolled / windowHeight;
    if (progress > 1) progress = 1;
    if (progress < 0) progress = 0;
    
    const maxFramesToShow = 90; 
    targetFrame = progress * maxFramesToShow;

    const progressBar = document.getElementById('scroll-progress');
    if (progressBar) {
        const docHeight = document.documentElement.scrollHeight - windowHeight;
        const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrolled / docHeight) * 100)) : 0;
        progressBar.style.width = pct + '%';
    }
}

window.addEventListener('scroll', updateScrollProgress);
window.addEventListener('resize', updateScrollProgress);
updateScrollProgress();

// Animation Loop with Lerp for buttery smooth scrubbing
function renderLoop() {
    const smoothing = 0.06; // Slow and smooth follow
    currentFrame += (targetFrame - currentFrame) * smoothing;
    
    const roundedFrame = Math.round(currentFrame);
    
    // Only draw if the rounded frame changes
    if (roundedFrame !== currentRenderedFrame && roundedFrame >= 0 && roundedFrame < frameCount) {
        drawFrame(roundedFrame);
    }
    
    requestAnimationFrame(renderLoop);
}
renderLoop();

// Intersection Observer for Reveal Animations
document.addEventListener("DOMContentLoaded", () => {
    const reveals = document.querySelectorAll(".reveal");
    
    const revealOptions = {
        threshold: 0.1,
        rootMargin: "0px 0px -100px 0px"
    };
    
    const revealOnScroll = new IntersectionObserver(function(entries, observer) {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add("active");
                observer.unobserve(entry.target);
            }
        });
    }, revealOptions);
    
    reveals.forEach(reveal => {
        revealOnScroll.observe(reveal);
    });

    // Smooth Count-Up Animation for Metrics (e.g. 0 -> 4+, 0 -> 100+)
    function animateCounter(el) {
        const target = parseInt(el.dataset.count, 10);
        if (isNaN(target) || el.dataset.animated === 'true') return;
        el.dataset.animated = 'true';

        const suffix = el.dataset.suffix || '';
        const duration = target <= 10 ? 950 : 1400;
        const startTime = performance.now();

        function tick(now) {
            const elapsed = now - startTime;
            const t = Math.min(1, elapsed / duration);
            // Ease-out cubic for natural deceleration
            const eased = 1 - Math.pow(1 - t, 3);
            const val = Math.round(eased * target);
            el.textContent = val + suffix;
            if (t < 1) {
                requestAnimationFrame(tick);
            } else {
                el.textContent = target + suffix;
            }
        }
        requestAnimationFrame(tick);
    }

    const counters = document.querySelectorAll('[data-count]');
    if (counters.length) {
        const triggerVisibleCounters = () => {
            counters.forEach(el => {
                if (el.dataset.animated === 'true') return;
                const rect = el.getBoundingClientRect();
                if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
                    animateCounter(el);
                }
            });
        };

        const counterObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    animateCounter(entry.target);
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.1 });

        counters.forEach(c => counterObserver.observe(c));
        window.addEventListener('scroll', triggerVisibleCounters, { passive: true });
        triggerVisibleCounters();
    }

    // Active Navigation Highlight on Scroll
    const navLinks = document.querySelectorAll('.nav-links a[href^="#"]');
    const sections = Array.from(navLinks)
        .map(link => document.querySelector(link.getAttribute('href')))
        .filter(Boolean);

    if (sections.length) {
        const navObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const id = '#' + entry.target.id;
                    navLinks.forEach(l => l.classList.toggle('active', l.getAttribute('href') === id));
                }
            });
        }, { rootMargin: '-35% 0px -55% 0px' });

        sections.forEach(sec => navObserver.observe(sec));
    }

    // Audio Toggle Logic
    document.querySelectorAll('.audio-toggle').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const video = btn.parentElement.querySelector('video');
            if (video) {
                video.muted = !video.muted;
                if (!video.muted) video.volume = 1.0;
                btn.innerHTML = video.muted ? '🔇' : '🔊';
            }
        });
    });
});
