(function () {
    'use strict';

    var FORM_ACTION = 'https://docs.google.com/forms/d/e/1FAIpQLSelv7kxqWAIFSjcdKiSpOg-Bh-uGmpnftLTesG_y1OlFcYq7g/formResponse';
    var LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

    var QUESTIONS = [
        {
            id: 'firstName',
            type: 'text',
            title: 'First Name',
            required: true,
            entry: 'entry.577488534',
            autocomplete: 'given-name',
            placeholder: 'Type your answer here...'
        },
        {
            id: 'lastName',
            type: 'text',
            title: 'Last Name',
            required: true,
            entry: 'entry.1773272906',
            autocomplete: 'family-name',
            placeholder: 'Type your answer here...'
        },
        {
            id: 'email',
            type: 'email',
            title: 'Email',
            required: true,
            entry: 'entry.1522759589',
            autocomplete: 'email',
            placeholder: 'name@example.com'
        },
        {
            id: 'company',
            type: 'checkbox',
            title: 'Which company were/are you affiliated with?',
            required: true,
            entry: 'entry.1715421560',
            hint: 'Select all that apply.',
            options: ['Tesla', 'SpaceX', 'X', 'xAI', 'NeuraLink'],
            other: true
        },
        {
            id: 'department',
            type: 'text',
            title: 'What department were/are you affiliated with?',
            required: false,
            entry: 'entry.329331073',
            placeholder: 'Type your answer here...'
        },
        {
            id: 'accredited',
            type: 'choice',
            title: 'Are you an accredited investor?',
            required: false,
            entry: 'entry.1796160118',
            helpHtml: '<p><strong>Important:</strong> You must self-identify as an accredited investor to receive <u>investment deals</u> from XSLA Ventures.</p><p><a href="https://www.sec.gov/resources-small-businesses/capital-raising-building-blocks/accredited-investors" target="_blank" rel="noopener">SEC.gov - Accredited Investors</a></p><p><em>Financial Criteria: Net worth over $1 million, excluding primary residence (individually or with spouse or partner). Or income over $200,000 (individually) or $300,000 (with spouse or partner) in each of the prior two years, and reasonably expects the same for the current year.</em></p>',
            options: ['Yes', 'No', 'Decline to Answer / Not Sure']
        },
        {
            id: 'checkSize',
            type: 'choice',
            title: "If you are an accredited investor, what's your expected or desired check size to invest into startups?",
            required: false,
            entry: 'entry.879533558',
            options: ['$1k - $5k', '$5k - $10k', '$10k - $25k', 'More than $25k', 'Decline to Answer / Not Sure']
        },
        {
            id: 'startingCompany',
            type: 'choice',
            title: 'Are you starting a company?',
            required: false,
            entry: 'entry.1903242686',
            options: ['Yes', 'No', 'Decline to Answer / Not Sure']
        },
        {
            id: 'raise',
            type: 'choice',
            title: 'If you are starting a company, how much are you looking to raise?',
            required: false,
            entry: 'entry.492013023',
            options: ['Less than $1M', 'More than $1M', 'Decline to Answer / Not Sure']
        }
    ];

    var answers = {
        firstName: '',
        lastName: '',
        email: '',
        company: [],
        companyOther: '',
        department: '',
        accredited: '',
        checkSize: '',
        startingCompany: '',
        raise: ''
    };

    var stage = document.getElementById('stage');
    var progressFill = document.getElementById('progressFill');
    var step = 0;
    var transitioning = false;
    var submitting = false;
    var activeChoice = 0;

    function isWelcome() { return step === 0; }
    function isThanks() { return step === QUESTIONS.length + 1; }
    function currentQuestion() { return QUESTIONS[step - 1]; }

    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function isValidEmail(value) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    }

    function choiceOptions(question) {
        var options = question.options.slice();
        if (question.other) options.push('Other');
        return options;
    }

    function updateProgress() {
        var pct = 0;
        if (isThanks()) pct = 100;
        else if (!isWelcome()) pct = Math.round((step / QUESTIONS.length) * 100);
        progressFill.style.width = pct + '%';
    }

    function setError(message) {
        var el = document.getElementById('networkError');
        if (el) el.textContent = message || '';
    }

    function readVisibleAnswer() {
        var question = currentQuestion();
        if (!question) return;
        if (question.type === 'text' || question.type === 'email') {
            var input = document.getElementById('networkInput');
            if (input) answers[question.id] = input.value.trim();
        }
        if (question.other) {
            var other = document.getElementById('networkOther');
            if (other) answers.companyOther = other.value.trim();
        }
    }

    function validateQuestion(question) {
        if (question.type === 'text' || question.type === 'email') {
            var value = answers[question.id];
            if (question.required && !value) return 'This question is required.';
            if (question.type === 'email' && value && !isValidEmail(value)) return 'Please enter a valid email address.';
            return '';
        }
        if (question.type === 'checkbox') {
            if (question.required && answers.company.length === 0) return 'Please select at least one option.';
            if (answers.company.indexOf('Other') !== -1 && !answers.companyOther) return 'Please enter your other company.';
            return '';
        }
        if (question.type === 'choice' && question.required && !answers[question.id]) {
            return 'Please choose an option.';
        }
        return '';
    }

    function buildPayload(source) {
        var data = source || answers;
        var params = new URLSearchParams();
        params.append('entry.577488534', data.firstName || '');
        params.append('entry.1773272906', data.lastName || '');
        params.append('entry.1522759589', data.email || '');

        var companyOrder = ['Tesla', 'SpaceX', 'X', 'xAI', 'NeuraLink', 'Other'];
        companyOrder.forEach(function (company) {
            if ((data.company || []).indexOf(company) === -1) return;
            if (company === 'Other') params.append('entry.1715421560', '__other_option__');
            else params.append('entry.1715421560', company);
        });
        if ((data.company || []).indexOf('Other') !== -1 && data.companyOther) {
            params.append('entry.1715421560.other_option_response', data.companyOther);
        }

        if (data.department) params.append('entry.329331073', data.department);
        if (data.accredited) params.append('entry.1796160118', data.accredited);
        if (data.checkSize) params.append('entry.879533558', data.checkSize);
        if (data.startingCompany) params.append('entry.1903242686', data.startingCompany);
        if (data.raise) params.append('entry.492013023', data.raise);

        params.append('fvv', '1');
        params.append('pageHistory', '0');
        params.append('submissionTimestamp', String(Date.now()));
        return params;
    }

    function renderWelcome() {
        stage.innerHTML =
            '<section class="network-card" id="networkCard">' +
                '<p class="network-kicker">Join the Network</p>' +
                '<h1 class="network-title">Join the XSLA Ventures Network</h1>' +
                '<p class="network-copy">We will send you the monthly newsletter and investment deals via email.<br>By submitting this form, you agree to receive communications from XSLA Ventures.</p>' +
                '<div class="network-actions">' +
                    '<button type="button" class="network-btn" id="startBtn">Start</button>' +
                '</div>' +
                '<p class="network-hint">press <kbd>Enter ↵</kbd></p>' +
            '</section>';
        document.getElementById('startBtn').addEventListener('click', goNext);
        document.getElementById('startBtn').focus();
    }

    function renderThanks() {
        stage.innerHTML =
            '<section class="network-card network-thanks" id="networkCard">' +
                '<h1 class="network-title">Thanks for submitting your application!</h1>' +
                '<p class="network-copy">We will send you the monthly newsletter and investment deals via email.</p>' +
                '<a class="network-home-link" href="./">Return to home</a>' +
            '</section>';
    }

    function renderQuestion() {
        var question = currentQuestion();
        var requiredMark = question.required ? ' <span class="network-required">*</span>' : '';
        var html =
            '<section class="network-card" id="networkCard">' +
                '<p class="network-kicker"><span>' + step + '</span><span class="network-kicker-arrow">→</span><span>' + QUESTIONS.length + '</span></p>' +
                '<h1 class="network-title">' + escapeHtml(question.title) + requiredMark + '</h1>';

        if (question.hint) html += '<p class="network-copy">' + escapeHtml(question.hint) + '</p>';
        if (question.helpHtml) html += '<div class="network-help">' + question.helpHtml + '</div>';

        if (question.type === 'text' || question.type === 'email') {
            html +=
                '<input class="network-input" id="networkInput" type="' + (question.type === 'email' ? 'email' : 'text') + '"' +
                ' value="' + escapeHtml(answers[question.id] || '') + '"' +
                ' placeholder="' + escapeHtml(question.placeholder || '') + '"' +
                (question.autocomplete ? ' autocomplete="' + question.autocomplete + '"' : '') +
                ' aria-required="' + (question.required ? 'true' : 'false') + '">';
        } else {
            var options = choiceOptions(question);
            html += '<div class="network-choices" id="networkChoices" role="' + (question.type === 'checkbox' ? 'group' : 'radiogroup') + '">';
            options.forEach(function (option, index) {
                var selected = question.type === 'checkbox'
                    ? answers.company.indexOf(option) !== -1
                    : answers[question.id] === option;
                html +=
                    '<button type="button" class="network-choice' + (selected ? ' is-selected' : '') + (index === activeChoice ? ' is-active' : '') + '"' +
                    ' data-index="' + index + '" data-value="' + escapeHtml(option) + '"' +
                    ' aria-pressed="' + (selected ? 'true' : 'false') + '">' +
                        '<span class="network-choice-key">' + LETTERS.charAt(index) + '</span>' +
                        '<span class="network-choice-label">' + escapeHtml(option) + '</span>' +
                    '</button>';
            });
            html += '</div>';
            if (question.other) {
                var showOther = answers.company.indexOf('Other') !== -1;
                html +=
                    '<input class="network-other-input" id="networkOther" type="text"' +
                    ' value="' + escapeHtml(answers.companyOther || '') + '"' +
                    ' placeholder="Other company"' +
                    (showOther ? '' : ' hidden') +
                    ' aria-label="Other company">';
            }
        }

        html +=
            '<p class="network-error" id="networkError" role="alert"></p>' +
            '<div class="network-actions">' +
                '<button type="button" class="network-btn network-btn-secondary" id="backBtn">Back</button>' +
                '<button type="button" class="network-btn" id="nextBtn">' + (step === QUESTIONS.length ? 'Submit' : 'OK') + '</button>' +
            '</div>' +
            '<p class="network-hint">press <kbd>Enter ↵</kbd>' + (question.required ? '' : ' · optional') + '</p>' +
            '</section>';

        stage.innerHTML = html;
        bindQuestion(question);
    }

    function bindQuestion(question) {
        document.getElementById('backBtn').addEventListener('click', goBack);
        document.getElementById('nextBtn').addEventListener('click', goNext);

        if (question.type === 'text' || question.type === 'email') {
            var input = document.getElementById('networkInput');
            input.addEventListener('input', function () {
                answers[question.id] = input.value;
                setError('');
            });
            input.focus();
            input.select();
            return;
        }

        var buttons = Array.prototype.slice.call(document.querySelectorAll('.network-choice'));
        buttons.forEach(function (button) {
            button.addEventListener('click', function () {
                selectChoice(question, Number(button.getAttribute('data-index')), true);
            });
        });

        var other = document.getElementById('networkOther');
        if (other) {
            other.addEventListener('input', function () {
                answers.companyOther = other.value;
                setError('');
            });
            if (answers.company.indexOf('Other') !== -1) other.focus();
        } else if (buttons[activeChoice]) {
            buttons[activeChoice].focus();
        }
    }

    function selectChoice(question, index, fromClick) {
        var options = choiceOptions(question);
        if (index < 0 || index >= options.length) return;
        activeChoice = index;
        var value = options[index];

        if (question.type === 'checkbox') {
            var pos = answers.company.indexOf(value);
            if (pos === -1) answers.company.push(value);
            else answers.company.splice(pos, 1);
            if (answers.company.indexOf('Other') === -1) answers.companyOther = '';
            setError('');
            refreshChoices(question);
            var other = document.getElementById('networkOther');
            if (other) {
                var showOther = answers.company.indexOf('Other') !== -1;
                other.hidden = !showOther;
                if (showOther && fromClick) other.focus();
            }
            return;
        }

        answers[question.id] = value;
        setError('');
        refreshChoices(question);
        if (fromClick) {
            window.setTimeout(function () {
                if (currentQuestion() === question) goNext();
            }, 180);
        }
    }

    function refreshChoices(question) {
        var options = choiceOptions(question);
        Array.prototype.forEach.call(document.querySelectorAll('.network-choice'), function (button, index) {
            var value = options[index];
            var selected = question.type === 'checkbox'
                ? answers.company.indexOf(value) !== -1
                : answers[question.id] === value;
            button.classList.toggle('is-selected', selected);
            button.classList.toggle('is-active', index === activeChoice);
            button.setAttribute('aria-pressed', selected ? 'true' : 'false');
        });
    }

    function render() {
        updateProgress();
        if (isWelcome()) renderWelcome();
        else if (isThanks()) renderThanks();
        else renderQuestion();
    }

    function transitionTo(nextStep) {
        if (transitioning) return;
        var card = document.getElementById('networkCard');
        transitioning = true;
        if (card) card.classList.add('is-leaving');
        window.setTimeout(function () {
            step = nextStep;
            transitioning = false;
            activeChoice = 0;
            render();
        }, card ? 180 : 0);
    }

    function goNext() {
        if (transitioning || submitting) return;
        if (isWelcome()) {
            transitionTo(1);
            return;
        }
        if (isThanks()) return;

        readVisibleAnswer();
        var question = currentQuestion();
        var error = validateQuestion(question);
        if (error) {
            setError(error);
            return;
        }

        if (step === QUESTIONS.length) {
            submitForm();
            return;
        }
        transitionTo(step + 1);
    }

    function goBack() {
        if (transitioning || submitting || step <= 0) return;
        readVisibleAnswer();
        transitionTo(step - 1);
    }

    function submitForm() {
        var nextBtn = document.getElementById('nextBtn');
        submitting = true;
        if (nextBtn) {
            nextBtn.disabled = true;
            nextBtn.textContent = 'Submitting...';
        }

        var payload = buildPayload();
        fetch(FORM_ACTION, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
            body: payload.toString()
        }).then(function () {
            submitting = false;
            transitionTo(QUESTIONS.length + 1);
        }).catch(function () {
            submitting = false;
            if (nextBtn) {
                nextBtn.disabled = false;
                nextBtn.textContent = 'Submit';
            }
            setError('Something went wrong. Please try again.');
        });
    }

    function onKeyDown(event) {
        if (transitioning || submitting || isThanks()) return;

        if (isWelcome()) {
            if (event.key === 'Enter') {
                event.preventDefault();
                goNext();
            }
            return;
        }

        var question = currentQuestion();
        var target = event.target;
        var typing = target && (target.id === 'networkInput' || target.id === 'networkOther');

        if (event.key === 'Enter') {
            event.preventDefault();
            goNext();
            return;
        }

        if (event.key === 'Escape' || (event.key === 'Backspace' && !typing)) {
            if (!typing) {
                event.preventDefault();
                goBack();
            }
            return;
        }

        if (typing) return;
        if (question.type !== 'choice' && question.type !== 'checkbox') return;

        var options = choiceOptions(question);
        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
            event.preventDefault();
            activeChoice = (activeChoice + 1) % options.length;
            refreshChoices(question);
            document.querySelectorAll('.network-choice')[activeChoice].focus();
            return;
        }
        if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
            event.preventDefault();
            activeChoice = (activeChoice - 1 + options.length) % options.length;
            refreshChoices(question);
            document.querySelectorAll('.network-choice')[activeChoice].focus();
            return;
        }

        var letterIndex = LETTERS.indexOf(event.key.toUpperCase());
        var numberIndex = /^[1-9]$/.test(event.key) ? Number(event.key) - 1 : -1;
        var index = letterIndex >= 0 ? letterIndex : numberIndex;
        if (index >= 0 && index < options.length) {
            event.preventDefault();
            selectChoice(question, index, question.type === 'choice');
        }
    }

    document.addEventListener('keydown', onKeyDown);
    render();

    window.XSLANetworkForm = {
        FORM_ACTION: FORM_ACTION,
        QUESTIONS: QUESTIONS,
        buildPayload: buildPayload,
        getAnswers: function () { return JSON.parse(JSON.stringify(answers)); }
    };
})();
