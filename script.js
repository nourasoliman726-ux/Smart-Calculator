

        // State
        let expression = '';
        let displayExpression = '';
        let result = '0';
        let lastResult = null;
        let history = '';
        let justCalculated = false;
        let memory = 0;
        let hasMemory = false;
        let angleMode = 'deg'; // 'deg' or 'rad'

        // DOM
        const resultEl = document.getElementById('result');
        const expressionEl = document.getElementById('expression');
        const historyEl = document.getElementById('history');
        const memIndicator = document.getElementById('memIndicator');

        function updateDisplay() {
            expressionEl.textContent = displayExpression;
            resultEl.textContent = result;

            // Adjust font size for long results
            if (result.length > 12) {
                resultEl.classList.add('small');
            } else {
                resultEl.classList.remove('small');
            }
        }

        function setMode(mode) {
            angleMode = mode;
            document.getElementById('degBtn').classList.toggle('active', mode === 'deg');
            document.getElementById('radBtn').classList.toggle('active', mode === 'rad');
        }

        function clearAll() {
            expression = '';
            displayExpression = '';
            result = '0';
            lastResult = null;
            history = '';
            justCalculated = false;
            historyEl.textContent = '';
            updateDisplay();
        }

        function inputNumber(num) {
            if (justCalculated) {
                expression = '';
                displayExpression = '';
                justCalculated = false;
            }

            // Prevent leading zeros
            if (num === '0' && expression === '0') return;
            if (expression === '0' && num !== '0') {
                expression = '';
                displayExpression = '';
            }

            expression += num;
            displayExpression += num;
            updateLiveResult();
            updateDisplay();
        }

        function inputDecimal() {
            if (justCalculated) {
                expression = '0';
                displayExpression = '0';
                justCalculated = false;
            }

            // Check if current number already has a decimal
            const parts = expression.split(/[\+\-\×\÷\(\)\^]/);
            const currentPart = parts[parts.length - 1];
            if (currentPart.includes('.')) return;

            if (expression === '' || /[\+\-\×\÷\(\^]$/.test(expression)) {
                expression += '0.';
                displayExpression += '0.';
            } else {
                expression += '.';
                displayExpression += '.';
            }
            updateDisplay();
        }

        function inputOperator(op) {
            justCalculated = false;

            // Allow starting with negative
            if (expression === '' && op === '−') {
                expression = '-';
                displayExpression = '−';
                updateDisplay();
                return;
            }

            if (expression === '') {
                if (lastResult !== null) {
                    expression = String(lastResult);
                    displayExpression = formatNumber(lastResult);
                } else {
                    return;
                }
            }

            // Replace last operator if there is one
            if (/[+\-×÷\^]$/.test(displayExpression)) {
                expression = expression.slice(0, -1);
                displayExpression = displayExpression.slice(0, -1);
            }

            const opMap = { '÷': '/', '×': '*', '−': '-', '+': '+' };
            expression += opMap[op] || op;
            displayExpression += op;
            updateDisplay();
        }

        function inputPower() {
            if (expression === '' || /[+\-*/\^(]$/.test(expression)) return;
            justCalculated = false;
            expression += '^';
            displayExpression += '^';
            updateDisplay();
        }

        function inputParen(paren) {
            justCalculated = false;

            if (paren === '(') {
                // Auto-multiply: 5( → 5*(
                if (expression !== '' && /[0-9\)]$/.test(expression)) {
                    expression += '*';
                    displayExpression += '×';
                }
                expression += '(';
                displayExpression += '(';
            } else {
                // Only add ) if there are unmatched (
                const open = (expression.match(/\(/g) || []).length;
                const close = (expression.match(/\)/g) || []).length;
                if (close < open && /[0-9\)]$/.test(expression)) {
                    expression += ')';
                    displayExpression += ')';
                }
            }
            updateLiveResult();
            updateDisplay();
        }

        function inputFunction(func) {
            if (justCalculated) {
                expression = '';
                displayExpression = '';
                justCalculated = false;
            }

            // Auto-multiply: 5sin → 5*sin
            if (expression !== '' && /[0-9\)]$/.test(expression)) {
                expression += '*';
                displayExpression += '×';
            }

            const funcMap = {
                'sin(': 'sin(',
                'cos(': 'cos(',
                'tan(': 'tan(',
                '√(': 'sqrt(',
                'log(': 'log(',
                'ln(': 'ln('
            };

            expression += funcMap[func] || func;
            displayExpression += func;
            updateDisplay();
        }

        function inputPercent() {
            if (expression === '') return;
            expression += '/100';
            displayExpression += '%';
            justCalculated = false;
            updateLiveResult();
            updateDisplay();
        }

        function toggleSign() {
            if (expression === '' || expression === '0') return;

            // Simple toggle for current number
            if (/^-?\d+\.?\d*$/.test(expression)) {
                if (expression.startsWith('-')) {
                    expression = expression.slice(1);
                    displayExpression = displayExpression.slice(1);
                } else {
                    expression = '-' + expression;
                    displayExpression = '−' + displayExpression;
                }
                updateLiveResult();
                updateDisplay();
            }
        }

        function backspace() {
            if (justCalculated) {
                clearAll();
                return;
            }

            if (expression.length === 0) return;

            // Check if we need to remove a function name
            const funcPatterns = ['sin(', 'cos(', 'tan(', 'sqrt(', 'log(', 'ln('];
            const dispPatterns = ['sin(', 'cos(', 'tan(', '√(', 'log(', 'ln('];

            let removed = false;
            for (let i = 0; i < funcPatterns.length; i++) {
                if (expression.endsWith(funcPatterns[i])) {
                    expression = expression.slice(0, -funcPatterns[i].length);
                    displayExpression = displayExpression.slice(0, -dispPatterns[i].length);
                    // Also remove auto-multiply
                    if (expression.endsWith('*')) {
                        expression = expression.slice(0, -1);
                        displayExpression = displayExpression.slice(0, -1);
                    }
                    removed = true;
                    break;
                }
            }

            if (!removed) {
                // Handle percent (removes /100)
                if (expression.endsWith('/100')) {
                    expression = expression.slice(0, -4);
                    displayExpression = displayExpression.slice(0, -1);
                } else {
                    expression = expression.slice(0, -1);
                    displayExpression = displayExpression.slice(0, -1);
                }
            }

            if (expression === '') {
                result = '0';
            } else {
                updateLiveResult();
            }
            updateDisplay();
        }

        function updateLiveResult() {
            try {
                const val = evaluateExpression(autoCloseParens(expression));
                if (val !== null && isFinite(val)) {
                    result = formatNumber(val);
                }
            } catch (e) {
                // Keep previous result
            }
        }

        function autoCloseParens(expr) {
            const open = (expr.match(/\(/g) || []).length;
            const close = (expr.match(/\)/g) || []).length;
            return expr + ')'.repeat(open - close);
        }

        function calculate() {
            if (expression === '') return;

            try {
                const fullExpr = autoCloseParens(expression);
                const val = evaluateExpression(fullExpr);

                if (val === null || !isFinite(val)) {
                    showError();
                    return;
                }

                history = displayExpression + ' =';
                historyEl.textContent = history;
                lastResult = val;
                result = formatNumber(val);
                expression = String(val);
                displayExpression = result;
                justCalculated = true;
                updateDisplay();

            } catch (e) {
                showError();
            }
        }

        function showError() {
            result = 'Error';
            resultEl.classList.add('error');
            updateDisplay();
            setTimeout(() => {
                resultEl.classList.remove('error');
                result = '0';
                expression = '';
                displayExpression = '';
                updateDisplay();
            }, 1000);
        }

        function formatNumber(num) {
            if (Number.isInteger(num) && Math.abs(num) < 1e15) {
                return num.toLocaleString('en-US');
            }

            // Handle very large or very small numbers
            if (Math.abs(num) >= 1e15 || (Math.abs(num) < 1e-10 && num !== 0)) {
                return num.toExponential(6);
            }

            // Round to avoid floating point issues
            const rounded = parseFloat(num.toPrecision(12));
            const str = String(rounded);

            // Format with commas for the integer part
            const parts = str.split('.');
            parts[0] = parseInt(parts[0]).toLocaleString('en-US');
            return parts.join('.');
        }

        // ===== Expression Evaluator (safe, no eval) =====
        function evaluateExpression(expr) {
            const tokens = tokenize(expr);
            const rpn = toRPN(tokens);
            return evaluateRPN(rpn);
        }

        function tokenize(expr) {
            const tokens = [];
            let i = 0;

            while (i < expr.length) {
                const ch = expr[i];

                // Skip spaces
                if (ch === ' ') { i++; continue; }

                // Numbers
                if (/[0-9.]/.test(ch)) {
                    let num = '';
                    while (i < expr.length && /[0-9.eE]/.test(expr[i])) {
                        num += expr[i++];
                    }
                    tokens.push({ type: 'number', value: parseFloat(num) });
                    continue;
                }

                // Functions
                if (/[a-z]/i.test(ch)) {
                    let func = '';
                    while (i < expr.length && /[a-z]/i.test(expr[i])) {
                        func += expr[i++];
                    }
                    tokens.push({ type: 'function', value: func });
                    continue;
                }

                // Operators
                if ('+-*/^'.includes(ch)) {
                    // Handle unary minus
                    if (ch === '-' && (tokens.length === 0 || 
                        tokens[tokens.length - 1].type === 'operator' ||
                        tokens[tokens.length - 1].value === '(')) {
                        // Unary minus: read next number
                        i++;
                        if (i < expr.length && /[0-9.]/.test(expr[i])) {
                            let num = '-';
                            while (i < expr.length && /[0-9.eE]/.test(expr[i])) {
                                num += expr[i++];
                            }
                            tokens.push({ type: 'number', value: parseFloat(num) });
                        } else {
                            // Unary minus before paren or function
                            tokens.push({ type: 'number', value: -1 });
                            tokens.push({ type: 'operator', value: '*' });
                        }
                        continue;
                    }
                    tokens.push({ type: 'operator', value: ch });
                    i++;
                    continue;
                }

                if (ch === '(') {
                    tokens.push({ type: 'lparen', value: '(' });
                    i++;
                    continue;
                }

                if (ch === ')') {
                    tokens.push({ type: 'rparen', value: ')' });
                    i++;
                    continue;
                }

                i++; // skip unknown
            }

            return tokens;
        }

        function toRPN(tokens) {
            const output = [];
            const stack = [];

            const precedence = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 3 };
            const rightAssoc = { '^': true };

            for (const token of tokens) {
                if (token.type === 'number') {
                    output.push(token);
                } else if (token.type === 'function') {
                    stack.push(token);
                } else if (token.type === 'operator') {
                    while (stack.length > 0) {
                        const top = stack[stack.length - 1];
                        if (top.type === 'operator' &&
                            ((rightAssoc[token.value] && precedence[top.value] > precedence[token.value]) ||
                             (!rightAssoc[token.value] && precedence[top.value] >= precedence[token.value]))) {
                            output.push(stack.pop());
                        } else break;
                    }
                    stack.push(token);
                } else if (token.type === 'lparen') {
                    stack.push(token);
                } else if (token.type === 'rparen') {
                    while (stack.length > 0 && stack[stack.length - 1].type !== 'lparen') {
                        output.push(stack.pop());
                    }
                    stack.pop(); // remove lparen
                    if (stack.length > 0 && stack[stack.length - 1].type === 'function') {
                        output.push(stack.pop());
                    }
                }
            }

            while (stack.length > 0) {
                output.push(stack.pop());
            }

            return output;
        }

        function evaluateRPN(rpn) {
            const stack = [];

            for (const token of rpn) {
                if (token.type === 'number') {
                    stack.push(token.value);
                } else if (token.type === 'operator') {
                    const b = stack.pop();
                    const a = stack.pop();
                    switch (token.value) {
                        case '+': stack.push(a + b); break;
                        case '-': stack.push(a - b); break;
                        case '*': stack.push(a * b); break;
                        case '/': 
                            if (b === 0) throw new Error('Division by zero');
                            stack.push(a / b); 
                            break;
                        case '^': stack.push(Math.pow(a, b)); break;
                    }
                } else if (token.type === 'function') {
                    const a = stack.pop();
                    const angle = angleMode === 'deg' ? a * Math.PI / 180 : a;
                    switch (token.value) {
                        case 'sin': stack.push(Math.sin(angle)); break;
                        case 'cos': stack.push(Math.cos(angle)); break;
                        case 'tan': stack.push(Math.tan(angle)); break;
                        case 'sqrt': stack.push(Math.sqrt(a)); break;
                        case 'log': stack.push(Math.log10(a)); break;
                        case 'ln': stack.push(Math.log(a)); break;
                        default: throw new Error('Unknown function');
                    }
                }
            }

            return stack[0];
        }

        // ===== Keyboard Support =====
        document.addEventListener('keydown', (e) => {
            e.preventDefault();
            const key = e.key;

            if (/^[0-9]$/.test(key)) inputNumber(key);
            else if (key === '.') inputDecimal();
            else if (key === '+') inputOperator('+');
            else if (key === '-') inputOperator('−');
            else if (key === '*') inputOperator('×');
            else if (key === '/') inputOperator('÷');
            else if (key === '^') inputPower();
            else if (key === '(') inputParen('(');
            else if (key === ')') inputParen(')');
            else if (key === 'Enter' || key === '=') calculate();
            else if (key === 'Backspace') backspace();
            else if (key === 'Escape' || key === 'c' || key === 'C') clearAll();
            else if (key === '%') inputPercent();
        });

        // ===== Ripple Effect =====
        document.querySelectorAll('button').forEach(btn => {
            btn.addEventListener('click', function(e) {
                const ripple = document.createElement('span');
                ripple.classList.add('ripple');
                const rect = this.getBoundingClientRect();
                ripple.style.left = (e.clientX - rect.left) + 'px';
                ripple.style.top = (e.clientY - rect.top) + 'px';
                this.appendChild(ripple);
                setTimeout(() => ripple.remove(), 500);
            });
        });

