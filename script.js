// script.js
// Physics and Interactions

// Mobile Menu Toggle
// (Implementing simple toggle for mobile nav)
const mobileBtn = document.querySelector('.mobile-menu-btn');
const navLinks = document.querySelector('.nav-links');

mobileBtn.addEventListener('click', () => {
    if (navLinks.style.display === 'flex') {
        navLinks.style.display = 'none';
        mobileBtn.innerHTML = '<i class="fas fa-bars"></i>';
    } else {
        navLinks.style.display = 'flex';
        navLinks.style.flexDirection = 'column';
        navLinks.style.position = 'absolute';
        navLinks.style.top = '100%';
        navLinks.style.left = '0';
        navLinks.style.width = '100%';
        navLinks.style.background = 'rgba(255, 255, 255, 0.95)';
        navLinks.style.padding = '2rem 5%';
        navLinks.style.gap = '1.5rem';
        navLinks.style.borderBottom = '1px solid var(--glass-border)';
        mobileBtn.innerHTML = '<i class="fas fa-times"></i>';
    }
});

// Setup Matter.js Physics Scenes
const { Engine, Render, Runner, World, Bodies, Mouse, MouseConstraint, Composite, Events } = Matter;

class PhysicsScene {
    constructor(containerSelector, gravityY = 0.2, enableClickBounce = true) {
        this.container = document.querySelector(containerSelector);
        if (!this.container) return;

        this.items = Array.from(this.container.querySelectorAll('.physics-item'));
        if (this.items.length === 0) return;

        this.gravityY = gravityY;
        this.enableClickBounce = enableClickBounce;

        // Wait for fonts & layout to load fully
        setTimeout(() => this.init(), 500);

        // Handle window resize
        let resizeTimer;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                this.destroy();
                this.init();
            }, 250);
        });
    }

    init() {
        this.container.classList.add('physics-active');

        // Setup Engine
        this.engine = Engine.create();
        this.world = this.engine.world;
        // Anti-gravity / Low-gravity feel
        this.engine.world.gravity.y = this.gravityY;

        // Container bounds
        const rect = this.container.getBoundingClientRect();
        this.width = this.container.clientWidth;
        this.height = this.container.clientHeight || rect.height;

        // If container height is 0, give it a default min height defined in CSS
        if (this.height === 0) this.height = 500;

        // Walls (thickness 60)
        const thickness = 60;
        const ground = Bodies.rectangle(this.width / 2, this.height + thickness / 2, this.width + 200, thickness, { isStatic: true });
        const ceiling = Bodies.rectangle(this.width / 2, -thickness / 2, this.width + 200, thickness, { isStatic: true });
        const leftWall = Bodies.rectangle(-thickness / 2, this.height / 2, thickness, this.height * 2, { isStatic: true });
        const rightWall = Bodies.rectangle(this.width + thickness / 2, this.height / 2, thickness, this.height * 2, { isStatic: true });

        World.add(this.world, [ground, ceiling, leftWall, rightWall]);

        this.bodiesDOM = [];

        // Distribute elements visually if they are hero icons
        const isHero = this.items[0].getAttribute('data-type') === 'hero';

        this.items.forEach((elem, index) => {
            let elemWidth = elem.offsetWidth;
            let elemHeight = elem.offsetHeight;
            let shape = elem.getAttribute('data-shape') || 'rectangle';

            let x, y;
            if (isHero) {
                // Random position in upper half
                x = Math.random() * (this.width - elemWidth) + (elemWidth / 2);
                y = Math.random() * (this.height / 2);
            } else {
                // Layout normally first? Just space them in a grid logic format
                // For simplicity, spawn them staggered 
                const cols = Math.floor(this.width / (elemWidth + 20));
                const c = index % (cols || 1);
                const r = Math.floor(index / (cols || 1));
                x = (c * (elemWidth + 30)) + (elemWidth / 2) + 20;
                y = (r * (elemHeight + 30)) + (elemHeight / 2) + 20;

                // Keep inside bounds
                x = Math.min(Math.max(x, elemWidth / 2), this.width - elemWidth / 2);
            }

            let body;
            const bodyOptions = {
                restitution: 0.8, // Bounciness
                friction: 0.1,
                frictionAir: 0.02,
            };

            if (shape === 'circle') {
                const radius = elemWidth / 2;
                body = Bodies.circle(x, y, radius, bodyOptions);
            } else {
                body = Bodies.rectangle(x, y, elemWidth, elemHeight, {
                    ...bodyOptions,
                    chamfer: { radius: 10 } // Slightly rounded corners
                });
            }

            World.add(this.world, body);
            this.bodiesDOM.push({ elem, body });

            if (this.enableClickBounce) {
                // Add DOM click to apply upward force (Bouncing clicked item)
                elem.addEventListener('mousedown', () => {
                    Matter.Body.applyForce(body, body.position, {
                        x: (Math.random() - 0.5) * 0.05,
                        y: -0.15 * body.mass // Anti-gravity push up
                    });
                });
            }
        });

        // Add mouse control
        const mouse = Mouse.create(this.container);
        const mouseConstraint = MouseConstraint.create(this.engine, {
            mouse: mouse,
            constraint: {
                stiffness: 0.2,
                render: { visible: false }
            }
        });

        // Prevent Matter from hijacking scroll events unless over an object
        mouseConstraint.mouse.element.removeEventListener('mousewheel', mouseConstraint.mouse.mousewheel);
        mouseConstraint.mouse.element.removeEventListener('DOMMouseScroll', mouseConstraint.mouse.mousewheel);

        World.add(this.world, mouseConstraint);

        // Run engine manually via requestAnimationFrame
        this.runner = Runner.create();
        Runner.run(this.runner, this.engine);

        // Render loop
        this.renderFrame = this.renderFrame.bind(this);
        requestAnimationFrame(this.renderFrame);
    }

    renderFrame() {
        if (!this.engine) return;

        // Sync DOM elements to Matter.js bodies
        this.bodiesDOM.forEach(({ elem, body }) => {
            const x = body.position.x - (elem.offsetWidth / 2);
            const y = body.position.y - (elem.offsetHeight / 2);
            const angle = body.angle;

            elem.style.transform = `translate(${x}px, ${y}px) rotate(${angle}rad)`;
        });

        this.reqId = requestAnimationFrame(this.renderFrame);
    }

    destroy() {
        if (this.engine) {
            cancelAnimationFrame(this.reqId);
            Runner.stop(this.runner);
            World.clear(this.engine.world);
            Engine.clear(this.engine);
            this.engine = null;
        }
        this.container.classList.remove('physics-active');
        this.items.forEach(elem => {
            elem.style.transform = '';
            // we could remove listeners, but since we are replacing/reusing we should be careful.
            // In a real app we'd cloneNode or manage listeners properly.
        });
    }
}

// Initialize sections
document.addEventListener("DOMContentLoaded", () => {
    // Hero: Light anti-gravity
    const heroScene = new PhysicsScene('#hero-icons-container', 0.1, true);

    // Services: Slightly heavier but bouncier
    const servicesScene = new PhysicsScene('#services-container', 0.3, true);

    // Portfolio: Light gravity
    const portfolioScene = new PhysicsScene('#portfolio-container', 0.2, true);

    // Form submission simulation
    const contactForm = document.getElementById('contactForm');
    if (contactForm) {
        contactForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const btn = contactForm.querySelector('button');
            const originalText = btn.textContent;
            btn.textContent = 'Sending...';
            btn.disabled = true;

            setTimeout(() => {
                btn.textContent = 'Message Sent!';
                btn.style.background = '#25D366'; // Green
                contactForm.reset();
                setTimeout(() => {
                    btn.textContent = originalText;
                    btn.style.background = '';
                    btn.disabled = false;
                }, 3000);
            }, 1000);
        });
    }

    // Interactive Background Orb Effect
    const mouseOrb = document.getElementById('mouse-orb');
    if (mouseOrb) {
        document.addEventListener('mousemove', (e) => {
            requestAnimationFrame(() => {
                mouseOrb.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
            });
        });
    }
});
