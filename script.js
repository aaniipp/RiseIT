
        // Conversion tracking. Events go to window.dataLayer, the format Google Tag
        // Manager / GA4 read. Nothing is sent anywhere until an analytics snippet is
        // added to index.html. Events: page_view, cta_click, form_open, form_start,
        // form_submit_success, form_submit_error.
        window.dataLayer = window.dataLayer || [];
        function trackEvent(name, params = {}) {
            window.dataLayer.push({ event: name, page: currentPage, ...params });
        }

        // Page navigation. Each page has its own URL hash (#join, #mentoring, ...),
        // so the Back button, bookmarks and shared links all work. A hash can also
        // point at a section inside a page (#about-section), which opens that page
        // and scrolls to the section.
        let currentPage = 'home';

        function renderPage(pageId, options = {}) {
            const nextPageElement = document.getElementById(pageId);
            if (!nextPageElement || !nextPageElement.classList.contains('page')) {
                return false;
            }

            const changed = currentPage !== pageId;
            if (changed) {
                const currentPageElement = document.getElementById(currentPage);
                if (currentPageElement) {
                    currentPageElement.style.display = 'none';
                    currentPageElement.classList.remove('active');
                }
                nextPageElement.style.display = 'block';
                nextPageElement.classList.add('active');
                currentPage = pageId;
                trackEvent('page_view', { page_path: location.pathname + location.hash });
            }

            // Close menus if open
            setMobileMenuOpen(false);
            setProgramsMenuOpen(false);

            if (changed && options.moveFocus !== false) {
                // Tell screen readers the page changed by moving focus to its heading
                const heading = nextPageElement.querySelector('h1');
                if (heading) {
                    heading.setAttribute('tabindex', '-1');
                    heading.focus({ preventScroll: true });
                }
            }
            return true;
        }

        // Short links that open a form directly, e.g. /#apply-mentee
        const FORM_LINKS = {
            'apply-mentee': 'menteeApplication',
            'apply-associate': 'associateApplication',
            'apply-mentor': 'mentorApplication',
            'partner-form': 'partnershipForm'
        };
        const FORM_OPENERS = {
            menteeApplication: () => showMenteeApplication(),
            associateApplication: () => showAssociateApplication(),
            mentorApplication: () => showMentorApplication(),
            partnershipForm: () => showPartnershipForm()
        };

        function syncPageWithUrl(options = {}) {
            const hash = decodeURIComponent(location.hash.slice(1)) || 'home';
            const target = FORM_LINKS[hash] || hash;

            if (renderPage(target, options)) {
                window.scrollTo({ top: 0, behavior: options.instant ? 'auto' : 'smooth' });
                return;
            }

            // A section inside a page: open its page, then scroll to it
            const section = document.getElementById(target);
            const page = section && section.closest('.page');
            if (page) {
                renderPage(page.id, { ...options, moveFocus: false });
                if (FORM_OPENERS[target]) {
                    FORM_OPENERS[target]();
                    trackEvent('form_open', { form: target, source: 'link' });
                    // Put keyboard/screen-reader users at the first field
                    const firstField = section.querySelector('input:not([type=hidden]), select, textarea');
                    if (firstField) firstField.focus({ preventScroll: true });
                } else {
                    // "View Syllabus" links: open that stream's weekly syllabus
                    const syllabus = section.closest('.card')?.querySelector('details.syllabus');
                    if (syllabus) syllabus.open = true;
                    section.scrollIntoView({ behavior: options.instant ? 'auto' : 'smooth' });
                }
                return;
            }

            renderPage('home', options);
        }

        // Kept for code that switches pages from JavaScript
        function showPage(pageId) {
            if (location.hash === '#' + pageId) {
                syncPageWithUrl();
            } else {
                location.hash = pageId;
            }
        }

        window.addEventListener('hashchange', () => syncPageWithUrl());

        // Track clicks on call-to-action buttons and links
        document.addEventListener('click', (e) => {
            const cta = e.target.closest('.btn-accent, .btn-primary, .btn-secondary');
            if (!cta || cta.disabled) return;
            trackEvent('cta_click', {
                label: cta.textContent.replace(/\s+/g, ' ').trim(),
                destination: cta.getAttribute('href') || cta.getAttribute('onclick') || 'submit'
            });
        });

        // Track the first time someone types into each form
        document.addEventListener('input', (e) => {
            const form = e.target.closest('form');
            if (!form || form.dataset.started) return;
            form.dataset.started = 'true';
            const container = form.closest('[id]');
            trackEvent('form_start', { form: form.id || (container && container.id) || 'unknown' });
        });

        // A link to the hash we're already on doesn't fire hashchange: re-sync so
        // it still closes the menus and scrolls to its target.
        document.addEventListener('click', (e) => {
            const link = e.target.closest('a[href^="#"]');
            if (link && link.getAttribute('href') !== '#' && link.hash === location.hash) {
                e.preventDefault();
                syncPageWithUrl();
            }
        });

        // Smooth scroll to section
        function scrollToSection(sectionId) {
            const section = document.getElementById(sectionId);
            if (section) {
                section.scrollIntoView({ behavior: 'smooth' });
            }
        }

        // Mobile menu toggle
        function setMobileMenuOpen(open) {
            const menu = document.getElementById('mobileMenu');
            const button = document.getElementById('mobileMenuButton');
            if (!menu) return;
            menu.classList.toggle('hidden', !open);
            if (button) {
                button.setAttribute('aria-expanded', String(open));
                button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
            }
        }

        function toggleMobileMenu() {
            const menu = document.getElementById('mobileMenu');
            setMobileMenuOpen(menu.classList.contains('hidden'));
        }

        // Programs dropdown (desktop): opens on hover, click, Enter or Space
        function setProgramsMenuOpen(open) {
            const menu = document.getElementById('programsMenu');
            const button = document.getElementById('programsMenuButton');
            if (!menu || !button) return;
            menu.classList.toggle('opacity-0', !open);
            menu.classList.toggle('invisible', !open);
            button.setAttribute('aria-expanded', String(open));
        }

        function toggleProgramsMenu() {
            const button = document.getElementById('programsMenuButton');
            setProgramsMenuOpen(button.getAttribute('aria-expanded') !== 'true');
        }

        document.addEventListener('DOMContentLoaded', () => {
            const button = document.getElementById('programsMenuButton');
            const menu = document.getElementById('programsMenu');
            if (!button || !menu) return;
            const wrapper = button.parentElement;

            // Close when focus leaves the dropdown
            wrapper.addEventListener('focusout', (e) => {
                if (!wrapper.contains(e.relatedTarget)) setProgramsMenuOpen(false);
            });

            // Escape closes and returns focus to the button
            wrapper.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
                    setProgramsMenuOpen(false);
                    button.focus();
                }
            });

            // Click anywhere else closes it
            document.addEventListener('click', (e) => {
                if (!wrapper.contains(e.target)) setProgramsMenuOpen(false);
            });
        });

        // Show application forms
        function showMenteeApplication() {
            document.getElementById('menteeApplication').classList.remove('hidden');
            document.getElementById('associateApplication').classList.add('hidden');
            if(document.getElementById('mentorApplication')) document.getElementById('mentorApplication').classList.add('hidden');
            document.getElementById('menteeApplication').scrollIntoView({ behavior: 'smooth' });
        }

        function showAssociateApplication() {
            document.getElementById('associateApplication').classList.remove('hidden');
            document.getElementById('menteeApplication').classList.add('hidden');
            if(document.getElementById('mentorApplication')) document.getElementById('mentorApplication').classList.add('hidden');
            document.getElementById('associateApplication').scrollIntoView({ behavior: 'smooth' });
        }

        function showMentorApplication() {
            if(document.getElementById('mentorApplication')) document.getElementById('mentorApplication').classList.remove('hidden');
            document.getElementById('menteeApplication').classList.add('hidden');
            document.getElementById('associateApplication').classList.add('hidden');
            if(document.getElementById('mentorApplication')) document.getElementById('mentorApplication').scrollIntoView({ behavior: 'smooth' });
        }

        // Contact form: point people to the dedicated form for partnerships and applications
        const CONTACT_SUBJECT_HINTS = {
            partnership: 'Tip: the <a href="#partner-form" class="text-accent-yellow underline">partnership form</a> asks for the details we need to reply.',
            joining: 'To apply, use the forms on the <a href="#join" class="text-accent-yellow underline">Join page</a>. Use this form for questions.'
        };

        document.addEventListener('DOMContentLoaded', () => {
            const subject = document.getElementById('contactSubject');
            const hint = document.getElementById('contactSubjectHint');
            if (!subject || !hint) return;
            const update = () => {
                const text = CONTACT_SUBJECT_HINTS[subject.value];
                hint.innerHTML = text || '';
                hint.hidden = !text;
            };
            subject.addEventListener('change', update);
            subject.form?.addEventListener('reset', () => setTimeout(update));
        });

        // type: optional partnership type to preselect (value of an option in #partnershipType)
        function showPartnershipForm(type) {
            const typeField = document.getElementById('partnershipType');
            if (type && typeField && [...typeField.options].some(o => o.value === type)) {
                typeField.value = type;
            }
            document.getElementById('partnershipForm').classList.remove('hidden');
            document.getElementById('partnershipForm').scrollIntoView({ behavior: 'smooth' });
        }

        // RiseTalk registration functions
        // Upcoming RiseTalk sessions. Add one here, plus a card with a "Save My Seat"
        // button inside #riseTalkUpcoming in index.html. Example:
        //
        // 'risetalk-4': {
        //     title: 'RiseTalk #4: Session title',
        //     speaker: 'Name - Role at Company',
        //     date: '20 February 2027',
        //     time: '09.00 - 12.00 WIB',
        //     endsAt: '2027-02-20T12:00:00+07:00',
        //     description: 'One or two sentences about the session.'
        // }
        const riseTalkEvents = {};

        function isRiseTalkEventOver(eventId) {
            const event = riseTalkEvents[eventId];
            return !!(event && event.endsAt && new Date(event.endsAt) < new Date());
        }

        // Hide cards for sessions that have ended (or aren't in riseTalkEvents),
        // and show the "no upcoming sessions" note when none are left.
        function applyRiseTalkEventStatus() {
            const upcoming = document.getElementById('riseTalkUpcoming');
            const note = document.getElementById('riseTalkNoUpcoming');
            if (!upcoming || !note) return;

            upcoming.querySelectorAll('button[onclick*="showRiseTalkRegistration("]').forEach(button => {
                const match = button.getAttribute('onclick').match(/showRiseTalkRegistration\('([\w-]+)'\)/);
                const card = button.closest('.card');
                if (card && (!match || !riseTalkEvents[match[1]] || isRiseTalkEventOver(match[1]))) card.hidden = true;
            });

            const hasOpen = [...upcoming.querySelectorAll('.card')].some(card => !card.hidden);
            upcoming.hidden = !hasOpen;
            note.hidden = hasOpen;
        }

        function showRiseTalkRegistration(eventId) {
            if (!riseTalkEvents[eventId] || isRiseTalkEventOver(eventId)) return;
            const event = riseTalkEvents[eventId];
            const eventDetails = document.getElementById('eventDetails');
            const eventIdField = document.getElementById('riseTalkEventId');
            
            eventDetails.innerHTML = `
                <h4 class="text-xl font-bold text-accent-yellow mb-3">${event.title}</h4>
                <p class="text-gray-300 mb-2"><strong>Speaker:</strong> ${event.speaker}</p>
                <p class="text-gray-300 mb-2"><strong>Date:</strong> ${event.date}</p>
                <p class="text-gray-300 mb-2"><strong>Time:</strong> ${event.time}</p>
                <p class="text-gray-300">${event.description}</p>
            `;
            
            eventIdField.value = eventId;
            restoreForm(document.getElementById('riseTalkForm'));
            trackEvent('form_open', { form: 'risetalk-registration', event: eventId });
            document.getElementById('riseTalkRegistration').classList.remove('hidden');
            document.getElementById('riseTalkRegistration').scrollIntoView({ behavior: 'smooth' });
        }

        function closeRiseTalkRegistration() {
            document.getElementById('riseTalkRegistration').classList.add('hidden');
            restoreForm(document.getElementById('riseTalkForm'));
            document.getElementById('riseTalkForm').reset();
        }

        // Enhanced input functions
        function updateCharCount(textareaId) {
            const textarea = document.getElementById(textareaId);
            const countElement = document.getElementById(textareaId + '-count');
            if (countElement) {
                const count = textarea.value.length;
                countElement.textContent = count;
                
                if (count > 500) {
                    countElement.style.color = '#ef4444';
                } else if (count > 400) {
                    countElement.style.color = '#f59e0b';
                } else {
                    countElement.style.color = '#9ca3af';
                }
            }
        }

        // Form submission handlers with API integration
        document.querySelectorAll('form').forEach(form => {
            form.addEventListener('submit', async function(e) {
                e.preventDefault();
                
                const formData = new FormData(this);
                const submitButton = this.querySelector('button[type="submit"]');
                const originalText = submitButton.textContent;
                
                // Show loading state
                submitButton.textContent = 'Submitting...';
                submitButton.disabled = true;
                
                let endpoint = '';
                let data = {};
                try {
                    
                    // Determine which form is being submitted
                    if (this.id === 'riseTalkForm') {
                        endpoint = '/api/risetalk-registration';
                        data = {
                            eventId: document.getElementById('riseTalkEventId').value,
                            firstName: document.getElementById('riseTalkFirstName').value,
                            lastName: document.getElementById('riseTalkLastName').value,
                            email: document.getElementById('riseTalkEmail').value,
                            phone: document.getElementById('riseTalkPhone').value,
                            organization: document.getElementById('riseTalkOrganization').value,
                            motivation: document.getElementById('riseTalkMotivation').value
                        };
                    } else if (this.closest('#menteeApplication')) {
                        endpoint = '/api/mentee-application';
                        data = {
                            firstName: document.getElementById('firstName').value,
                            lastName: document.getElementById('lastName').value,
                            email: document.getElementById('email').value,
                            phone: document.getElementById('phone').value,
                            university: document.getElementById('university').value,
                            major: document.getElementById('major').value,
                            mentoringTrack: document.getElementById('mentoringTrack').value,
                            motivation: document.getElementById('motivation').value
                        };
                    } else if (this.closest('#associateApplication')) {
                        endpoint = '/api/associate-application';
                        data = {
                            firstName: document.getElementById('assocFirstName').value,
                            lastName: document.getElementById('assocLastName').value,
                            email: document.getElementById('assocEmail').value,
                            positionAppliedFor: document.getElementById('assocPosition').value,
                            motivation: document.getElementById('assocMotivation').value,
                            relevantExperience: document.getElementById('assocExperience').value
                        };
                    } else if (this.closest('#partnershipForm')) {
                        endpoint = '/api/partnership-inquiry';
                        data = {
                            organizationName: document.getElementById('orgName').value,
                            industry: document.getElementById('industry').value,
                            contactPerson: document.getElementById('contactPerson').value,
                            email: document.getElementById('partnerEmail').value,
                            partnershipType: document.getElementById('partnershipType').value,
                            proposal: document.getElementById('partnershipProposal').value
                        };
                    } else if (this.closest('#mentorApplication')) {
                        endpoint = '/api/mentor-application';
                        data = {
                            fullName: document.getElementById('mentorName').value,
                            email: document.getElementById('mentorEmail').value,
                            linkedinUrl: document.getElementById('mentorLinkedin').value,
                            currentRole: document.getElementById('mentorRole').value,
                            company: document.getElementById('mentorCompany').value,
                            preferredEngagement: document.getElementById('mentorEngagement').value
                        };
                    } else if (this.closest('#contact') && this.querySelector('#contactSubject')) {
                        endpoint = '/api/contact-message';
                        data = {
                            firstName: document.getElementById('contactFirstName').value,
                            lastName: document.getElementById('contactLastName').value,
                            email: document.getElementById('contactEmail').value,
                            subject: document.getElementById('contactSubject').value,
                            message: document.getElementById('contactMessage').value
                        };
                    }
                    
                    if (!endpoint) {
                        throw new Error('No endpoint is set up for this form.');
                    }

                    {
                        const response = await fetch(endpoint, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(data)
                        });
                        const result = await response.json().catch(() => ({}));
                        if (!response.ok || !result.ok) {
                            const error = new Error(result.error || `Request failed (${response.status})`);
                            error.status = response.status;
                            throw error;
                        }

                        const formKey = endpoint.split('/').pop();
                        trackEvent('form_submit_success', { form: formKey });

                        // Replace the form with a thank-you panel the person can't miss
                        showFormSuccess(this, formKey, data);

                        // Reset form (ready if they choose to send another)
                        this.reset();

                        // Reset character counts
                        this.querySelectorAll('[id$="-count"]').forEach(countElement => {
                            countElement.textContent = '0';
                            countElement.style.color = '#9ca3af';
                        });
                    }
                    
                } catch (error) {
                    console.error('Form submission error:', error);
                    trackEvent('form_submit_error', { form: (endpoint || '').split('/').pop() || 'unknown' });
                    showNotification('error', error.status === 429
                        ? 'You\'ve sent several forms in a short time. Please wait about 15 minutes and try again — your answers are still here.'
                        : 'We couldn\'t send your submission. Your answers are still here — please try again, or email riseit.consulting@gmail.com.');
                } finally {
                    // Reset button state
                    submitButton.textContent = originalText;
                    submitButton.disabled = false;
                }
            });
        });

        // Thank-you panel shown in place of a submitted form
        const FORM_SUCCESS_COPY = {
            'mentee-application': 'your mentee application',
            'associate-application': 'your associate application',
            'mentor-application': 'your mentor request',
            'partnership-inquiry': 'your partnership inquiry',
            'risetalk-registration': 'your RiseTalk registration',
            'contact-message': 'your message'
        };

        function escapeHtml(value) {
            return String(value).replace(/[&<>"']/g, ch => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
            })[ch]);
        }

        function showFormSuccess(form, formKey, data) {
            restoreForm(form);

            const name = (data.firstName || data.fullName || data.contactPerson || '').trim().split(' ')[0];
            const email = (data.email || '').trim();
            const what = FORM_SUCCESS_COPY[formKey] || 'your submission';

            const panel = document.createElement('div');
            panel.className = 'form-success text-center py-6';
            panel.setAttribute('role', 'status');
            panel.setAttribute('tabindex', '-1');
            panel.innerHTML = `
                <div class="w-14 h-14 mx-auto mb-5 rounded-full bg-accent-yellow/15 flex items-center justify-center">
                    <svg class="w-7 h-7 text-accent-yellow" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path>
                    </svg>
                </div>
                <h4 class="text-2xl font-bold text-white mb-3">Thank you${name ? ', ' + escapeHtml(name) : ''}!</h4>
                <p class="text-gray-300 text-lg mb-2">We've received ${what}.</p>${formKey === 'mentee-application'
                    ? `
                <p class="text-gray-300 mb-2">Next, we'll invite you to an interview. Results are announced within 2 weeks of your interview.</p>`
                    : formKey === 'risetalk-registration'
                    ? `
                <p class="text-gray-300 mb-2">We'll email you the session details before the event.</p>`
                    : formKey === 'partnership-inquiry'
                    ? `
                <p class="text-gray-300 mb-2">We reply to partnership inquiries within 1 week.</p>`
                    : formKey === 'contact-message'
                    ? `
                <p class="text-gray-300 mb-2">We reply within 1 week.</p>`
                    : ''}
                <p class="text-gray-400 mb-8">${email
                    ? `We'll reply to <span class="text-white">${escapeHtml(email)}</span> — keep an eye on your inbox and spam folder.`
                    : 'We\'ll get back to you soon.'}</p>
                <div class="flex flex-col sm:flex-row gap-3 justify-center">
                    <a href="#home" class="btn-accent text-base text-center w-full sm:w-auto !px-6">Back to home</a>
                    <a href="https://www.instagram.com/riseit.consulting/" target="_blank" rel="noopener"
                        class="btn-secondary text-base text-center w-full sm:w-auto !px-6">Follow us on Instagram</a>
                </div>
                <button type="button" class="mt-6 text-sm text-gray-400 underline hover:text-white">Send another response</button>
            `;
            panel.querySelector('button').addEventListener('click', () => {
                restoreForm(form);
                const firstField = form.querySelector('input:not([type=hidden]), select, textarea');
                if (firstField) firstField.focus();
            });

            form.hidden = true;
            form.after(panel);
            panel.focus({ preventScroll: true });
            panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }

        function restoreForm(form) {
            const next = form.nextElementSibling;
            if (next && next.classList.contains('form-success')) next.remove();
            form.hidden = false;
            delete form.dataset.started;
        }

        // Notification system
        function showNotification(type, message) {
            const notification = document.createElement('div');
            notification.className = `fixed top-4 right-4 z-50 p-4 rounded-lg shadow-lg transform transition-all duration-300 ${
                type === 'success' ? 'bg-green-500' : 'bg-red-500'
            } text-white`;
            notification.innerHTML = `
                <div class="flex items-center">
                    <div class="flex-shrink-0">
                        ${type === 'success'
                            ? '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>'
                            : '<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>'
                        }
                    </div>
                    <div class="ml-3">
                        <p class="text-sm font-medium">${message}</p>
                    </div>
                    <div class="ml-auto pl-3">
                        <button onclick="this.parentElement.parentElement.parentElement.remove()" class="text-white hover:text-gray-200">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                            </svg>
                        </button>
                    </div>
                </div>
            `;
            
            document.body.appendChild(notification);
            
            // Animate in
            setTimeout(() => {
                notification.style.transform = 'translateX(0)';
            }, 100);
            
            // Auto remove after 5 seconds
            setTimeout(() => {
                notification.style.transform = 'translateX(100%)';
                setTimeout(() => notification.remove(), 300);
            }, 5000);
        }

        // Add smooth scroll behavior
        document.documentElement.style.scrollBehavior = 'smooth';

        // Add intersection observer for animations
        const observerOptions = {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        };

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.style.opacity = '1';
                    entry.target.style.transform = 'translateY(0)';
                }
            });
        }, observerOptions);

        // Initialize enhanced inputs and textareas
        document.addEventListener('DOMContentLoaded', () => {
            // Initialize home page
            const homePage = document.getElementById('home');
            if (homePage) {
                homePage.style.display = 'block';
                homePage.classList.add('active');
            }

            applyRiseTalkEventStatus();

            // Open the page the URL points at (e.g. a shared link to #join)
            if (location.hash) {
                syncPageWithUrl({ instant: true, moveFocus: false });
            }

            // Observe all cards for animation
            document.querySelectorAll('.card').forEach(card => {
                card.style.opacity = '0';
                card.style.transform = 'translateY(30px)';
                card.style.transition = 'all 0.6s ease';
                observer.observe(card);
            });

            // Add character count listeners to textareas
            document.querySelectorAll('textarea[id]').forEach(textarea => {
                textarea.addEventListener('input', () => updateCharCount(textarea.id));
                updateCharCount(textarea.id);
            });

            // Add focus effects to enhanced inputs
            document.querySelectorAll('.enhanced-input, .enhanced-textarea, .enhanced-select').forEach(input => {
                input.addEventListener('focus', function() {
                    this.style.transform = 'scale(1.02)';
                    this.style.boxShadow = '0 0 0 3px rgba(237, 246, 125, 0.1)';
                });
                
                input.addEventListener('blur', function() {
                    this.style.transform = '';
                    this.style.boxShadow = '';
                });
            });
        });