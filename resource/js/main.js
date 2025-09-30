class Slider {
    constructor(container, options = {}) {
        this.container = container;
        this.wrapper = container.querySelector('.slider-wrapper');
        this.images = Array.from(this.wrapper.children);

        this.prevButton = container.querySelector('.nav-button.prev');
        this.nextButton = container.querySelector('.nav-button.next');
        this.dotsContainer = container.querySelector('.slider-dots');

        // opções
        this.settings = Object.assign({
            autoPlay: true,
            delay: 5000,
            dragThreshold: 50,
            clickThreshold: 5,
            transitionDuration: 700,
            loop: true
        }, options);

        // estado
        this.currentIndex = 1; // começa no 1º real (depois do clone inicial)
        this.imageWidth = 0;
        this.autoScrollInterval = null;

        this.isDragging = false;
        this.startX = 0;
        this.currentTranslate = 0;
        this.prevTranslate = 0;

        this.boundMove = false;
        this.boundEnd = false;

        this.init();
    }

    init() {
        if (this.settings.loop) this.setupClones();
        this.recomputeImageWidth();
        this.setupDots();
        this.goToSlide(this.currentIndex, false); // sem animação inicial
        this.bindEvents();
        if (this.settings.autoPlay) this.startAutoScroll();
    }

    setupClones() {
        const firstClone = this.images[0].cloneNode(true);
        const lastClone = this.images[this.images.length - 1].cloneNode(true);

        firstClone.classList.add('clone');
        lastClone.classList.add('clone');

        this.wrapper.appendChild(firstClone);
        this.wrapper.insertBefore(lastClone, this.images[0]);

        this.images = Array.from(this.wrapper.children);
    }

    recomputeImageWidth() {
        this.imageWidth = this.container.clientWidth || 
                          (this.images[0] ? this.images[0].clientWidth : 0);
    }

    goToSlide(index, animate = true) {
        this.currentIndex = index;
        this.wrapper.style.transition = animate
            ? `transform ${this.settings.transitionDuration}ms ease-in-out`
            : 'none';

        this.currentTranslate = -this.currentIndex * this.imageWidth;
        this.wrapper.style.transform = `translateX(${this.currentTranslate}px)`;

        this.wrapper.addEventListener('transitionend', this.handleLoop, { once: true });
        this.updateDots();
    }

    handleLoop = () => {
        if (!this.settings.loop) return;
        if (this.images[this.currentIndex].classList.contains('clone')) {
            this.wrapper.style.transition = 'none';
            if (this.currentIndex === 0) {
                this.currentIndex = this.images.length - 2; // último real
            } else if (this.currentIndex === this.images.length - 1) {
                this.currentIndex = 1; // primeiro real
            }
            this.currentTranslate = -this.currentIndex * this.imageWidth;
            this.wrapper.style.transform = `translateX(${this.currentTranslate}px)`;
        }
    }

    nextSlide() {
        this.goToSlide(this.currentIndex + 1);
    }

    prevSlide() {
        this.goToSlide(this.currentIndex - 1);
    }

    // ----------------------------
    // Auto scroll
    // ----------------------------
    startAutoScroll() {
        if (this.autoScrollInterval) return;
        this.autoScrollInterval = setInterval(() => this.nextSlide(), this.settings.delay);
    }

    pauseAutoScroll() {
        clearInterval(this.autoScrollInterval);
        this.autoScrollInterval = null;
    }

    restartAutoScroll(immediate = true, delay = 600) {
        this.pauseAutoScroll();
        if (immediate) {
            this.startAutoScroll();
        } else {
            setTimeout(() => this.startAutoScroll(), delay);
        }
    }

    // ----------------------------
    // Dots
    // ----------------------------
    setupDots() {
        this.dotsContainer.innerHTML = '';
        const totalReais = this.settings.loop ? this.images.length - 2 : this.images.length;

        for (let i = 0; i < totalReais; i++) {
            const dot = document.createElement('button');
            dot.classList.add('dot');
            dot.type = 'button';
            dot.addEventListener('click', () => {
                this.goToSlide(this.settings.loop ? i + 1 : i);
                this.restartAutoScroll(true);
            });
            this.dotsContainer.appendChild(dot);
        }
        this.updateDots();
    }

    updateDots() {
        const dots = this.dotsContainer.querySelectorAll('.dot');
        const realIndex = this.settings.loop ? this.currentIndex - 1 : this.currentIndex;
        dots.forEach((dot, i) => {
            dot.classList.toggle('active', i === realIndex);
        });
    }

    // ----------------------------
    // Drag / Swipe
    // ----------------------------
    getX(event) {
        if (event.type.includes('touch')) {
            return event.touches[0]?.pageX ?? event.changedTouches[0]?.pageX ?? 0;
        }
        return event.pageX ?? event.clientX ?? 0;
    }

    dragStart = (event) => {
        if (event.type === 'mousedown' && event.button !== 0) return;

        this.pauseAutoScroll();
        this.isDragging = true;
        this.startX = this.getX(event);
        this.prevTranslate = this.currentTranslate;
        this.wrapper.style.transition = 'none';

        if (!this.boundMove) {
            window.addEventListener('mousemove', this.dragMove);
            window.addEventListener('touchmove', this.dragMove, { passive: false });
            this.boundMove = true;
        }
        if (!this.boundEnd) {
            window.addEventListener('mouseup', this.dragEnd);
            window.addEventListener('touchend', this.dragEnd);
            window.addEventListener('touchcancel', this.dragEnd);
            this.boundEnd = true;
        }
    }

    dragMove = (event) => {
        if (!this.isDragging) return;
        if (event.type === 'touchmove') event.preventDefault();

        const currentX = this.getX(event);
        const moveX = currentX - this.startX;
        this.currentTranslate = this.prevTranslate + moveX;

        this.wrapper.style.transform = `translateX(${this.currentTranslate}px)`;
    }

    dragEnd = (event) => {
        if (!this.isDragging) {
            this.removeDragListeners();
            return;
        }
        this.isDragging = false;
        this.wrapper.style.transition = `transform ${this.settings.transitionDuration}ms ease-in-out`;

        const endX = this.getX(event);
        const movedBy = endX - this.startX;

        if (Math.abs(movedBy) < this.settings.clickThreshold) {
            this.goToSlide(this.currentIndex);
        } else if (movedBy < -this.settings.dragThreshold) {
            this.nextSlide();
        } else if (movedBy > this.settings.dragThreshold) {
            this.prevSlide();
        } else {
            this.goToSlide(this.currentIndex);
        }

        this.removeDragListeners();
        this.restartAutoScroll(false, 650);
    }

    removeDragListeners() {
        if (this.boundMove) {
            window.removeEventListener('mousemove', this.dragMove);
            window.removeEventListener('touchmove', this.dragMove);
            this.boundMove = false;
        }
        if (this.boundEnd) {
            window.removeEventListener('mouseup', this.dragEnd);
            window.removeEventListener('touchend', this.dragEnd);
            window.removeEventListener('touchcancel', this.dragEnd);
            this.boundEnd = false;
        }
    }

    // ----------------------------
    // Eventos gerais
    // ----------------------------
    bindEvents() {
        this.prevButton.addEventListener('click', () => {
            this.prevSlide();
            this.restartAutoScroll(true);
        });
        this.nextButton.addEventListener('click', () => {
            this.nextSlide();
            this.restartAutoScroll(true);
        });

        this.container.addEventListener('mouseenter', () => this.pauseAutoScroll());
        this.container.addEventListener('mouseleave', () => this.restartAutoScroll(false, 350));

        this.container.addEventListener('mousedown', this.dragStart);
        this.container.addEventListener('touchstart', this.dragStart, { passive: false });

        if (window.ResizeObserver) {
            const ro = new ResizeObserver(() => {
                this.recomputeImageWidth();
                this.goToSlide(this.currentIndex, false);
            });
            ro.observe(this.container);
        } else {
            window.addEventListener('resize', () => {
                this.recomputeImageWidth();
                this.goToSlide(this.currentIndex, false);
            });
        }
    }
}
