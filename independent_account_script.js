// 통장별 독립 관리 시스템
class IndependentAccountManager {
    constructor() {
        // 3개 통장 정의
        this.accounts = {
            'DBE_CN': {
                id: 'DBE_CN',
                company: '도방에너지',
                name: '창녕지점 통장',
                bank: '경남은행',
                type: 'NORMAL',
                balance: 0,
                creditLimit: 0
            },
            'DBE_GA': {
                id: 'DBE_GA',
                company: '도방에너지',
                name: '가음정동지점 통장',
                bank: '경남은행',
                type: 'NORMAL',
                balance: 0,
                creditLimit: 0
            },
            'DBS_MAIN': {
                id: 'DBS_MAIN',
                company: '도방육종',
                name: '마이너스 통장',
                bank: '경남은행',
                type: 'MINUS',
                balance: 0,
                creditLimit: 250000000
            }
        };

        // 데이터 저장소
        this.unpaidBills = [];  // 통합 미지급금 관리
        
        // 통장별 독립 데이터
        this.accountData = {
            'DBE_CN': {
                incomeSchedules: [],
                expenseSchedules: [],
                fixedIncomes: [],
                fixedExpenses: []
            },
            'DBE_GA': {
                incomeSchedules: [],
                expenseSchedules: [],
                fixedIncomes: [],
                fixedExpenses: []
            },
            'DBS_MAIN': {
                incomeSchedules: [],
                expenseSchedules: [],
                fixedIncomes: [],
                fixedExpenses: []
            }
        };

        // 현재 선택된 통장
        this.selectedAccount = null;

        this.init();
    }

    init() {
        this.loadData();
        this.bindEvents();
        this.renderUnpaidBills();
        this.updateAccountBalances();
        this.initDateSelectors();
    }

    // ================== 데이터 관리 ==================
    loadData() {
        try {
            // 새 저장키로 시도
            let saved = localStorage.getItem('dobangExpenseManager');
            
            // 이전 데이터 마이그레이션
            if (!saved) {
                const oldSaved = localStorage.getItem('independentAccountData');
                if (oldSaved) {
                    const oldData = JSON.parse(oldSaved);
                    // 새 형식으로 저장
                    const newData = {
                        accounts: oldData.accounts || this.accounts,
                        unpaidBills: oldData.unpaidBills || [],
                        accountData: oldData.accountData || this.accountData,
                        lastUpdated: new Date().toISOString(),
                        version: '1.0'
                    };
                    localStorage.setItem('dobangExpenseManager', JSON.stringify(newData));
                    localStorage.removeItem('independentAccountData'); // 이전 데이터 삭제
                    saved = JSON.stringify(newData);
                }
            }
            
            if (saved) {
                const data = JSON.parse(saved);
                this.accounts = { ...this.accounts, ...data.accounts };
                this.unpaidBills = data.unpaidBills || [];
                this.accountData = { ...this.accountData, ...data.accountData };
                
                console.log('데이터 로드 완료:', data.lastUpdated || '이전 버전');
            }
        } catch (error) {
            console.error('데이터 로드 실패:', error);
            alert('저장된 데이터를 불러오는데 실패했습니다. 기본값으로 시작합니다.');
        }
    }

    saveData() {
        try {
            const data = {
                accounts: this.accounts,
                unpaidBills: this.unpaidBills,
                accountData: this.accountData,
                lastUpdated: new Date().toISOString(),
                version: '1.0'
            };
            
            localStorage.setItem('dobangExpenseManager', JSON.stringify(data));
            
            // 백업 데이터도 저장 (최대 3개)
            this.createBackup(data);
            
            console.log('데이터 저장 완료:', new Date().toLocaleString());
        } catch (error) {
            console.error('데이터 저장 실패:', error);
            alert('데이터 저장에 실패했습니다. 브라우저 저장공간을 확인하세요.');
        }
    }

    // 백업 생성
    createBackup(data) {
        try {
            const backups = JSON.parse(localStorage.getItem('dobangExpenseManager_backups') || '[]');
            
            backups.unshift({
                ...data,
                backupDate: new Date().toISOString()
            });
            
            // 최대 3개 백업만 유지
            if (backups.length > 3) {
                backups.splice(3);
            }
            
            localStorage.setItem('dobangExpenseManager_backups', JSON.stringify(backups));
        } catch (error) {
            console.error('백업 생성 실패:', error);
        }
    }

    // ================== 이벤트 바인딩 ==================
    bindEvents() {
        // 메인 탭 이벤트
        document.querySelectorAll('.main-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.showMainSection(btn.getAttribute('data-section'));
            });
        });

        // 통장 선택 이벤트
        document.querySelectorAll('.account-card').forEach(card => {
            card.addEventListener('click', () => {
                this.selectAccount(card.getAttribute('data-account'));
            });
        });

        // 하부 탭 이벤트
        document.addEventListener('click', (e) => {
            if (e.target.matches('.sub-tab-btn')) {
                this.showSubSection(e.target.getAttribute('data-subtab'));
            }
        });

        // 폼 이벤트들
        this.bindFormEvents();

        // 필터 이벤트
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.filterUnpaidBills(btn.getAttribute('data-filter'));
            });
        });
    }

    bindFormEvents() {
        // 미지급금 추가
        const unpaidForm = document.getElementById('unpaidBillForm');
        if (unpaidForm) {
            unpaidForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.addUnpaidBill();
            });
        }

        // 입금예정 추가
        const incomeForm = document.getElementById('incomeScheduleForm');
        if (incomeForm) {
            incomeForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.addIncomeSchedule();
            });
        }

        // 출금예정 추가
        const expenseForm = document.getElementById('expenseScheduleForm');
        if (expenseForm) {
            expenseForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.addExpenseSchedule();
            });
        }

        // 고정입금 추가
        const fixedIncomeForm = document.getElementById('fixedIncomeForm');
        if (fixedIncomeForm) {
            fixedIncomeForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.addFixedIncome();
            });
        }

        // 고정출금 추가
        const fixedExpenseForm = document.getElementById('fixedExpenseForm');
        if (fixedExpenseForm) {
            fixedExpenseForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.addFixedExpense();
            });
        }
    }

    // ================== 메인 섹션 관리 ==================
    showMainSection(sectionId) {
        // 모든 메인 탭 비활성화
        document.querySelectorAll('.main-tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelectorAll('.content-section').forEach(section => {
            section.classList.remove('active');
        });

        // 선택된 탭 활성화
        document.querySelector(`[data-section="${sectionId}"]`).classList.add('active');
        document.getElementById(sectionId).classList.add('active');

        if (sectionId === 'unpaid-bills-section') {
            this.renderUnpaidBills();
        }
    }

    // ================== 미지급금 관리 (통합) ==================
    addUnpaidBill() {
        const form = document.getElementById('unpaidBillForm');
        const formData = new FormData(form);

        const bill = {
            id: Date.now(),
            company: formData.get('company'),
            vendor: formData.get('vendor'),
            description: formData.get('description'),
            amount: parseFloat(formData.get('amount')),
            dueDate: formData.get('dueDate'),
            priority: formData.get('priority'),
            status: 'PENDING',
            createdAt: new Date().toISOString()
        };

        this.unpaidBills.push(bill);
        this.saveData();
        this.renderUnpaidBills();
        form.reset();
        
        this.showMessage('미지급금이 추가되었습니다.', 'success');
    }

    filterUnpaidBills(filter) {
        // 필터 버튼 상태 업데이트
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-filter="${filter}"]`).classList.add('active');

        // 필터링된 목록 렌더링
        this.renderUnpaidBills(filter);
    }

    renderUnpaidBills(filter = 'ALL') {
        const container = document.getElementById('unpaidBillsTable');
        
        let bills = this.unpaidBills.filter(bill => bill.status === 'PENDING');
        if (filter !== 'ALL') {
            bills = bills.filter(bill => bill.company === filter);
        }

        // 회사별로 그룹화
        const groupedBills = this.groupBillsByCompany(bills);

        if (bills.length === 0) {
            container.innerHTML = '<p class="no-data">등록된 미지급금이 없습니다.</p>';
            return;
        }

        let html = `
            <div class="bulk-actions-section">
                <div class="selection-summary">
                    <span id="selectedCount">선택된 항목: 0개</span>
                    <div class="bulk-action-buttons">
                        <button class="btn btn-primary" onclick="manager.showBulkMoveModal()">선택 항목 출금예정으로 배정</button>
                        <button class="btn btn-danger" onclick="manager.bulkDeleteUnpaidBills()">선택 항목 삭제</button>
                        <button class="btn btn-secondary" onclick="manager.clearAllSelections()">선택 해제</button>
                    </div>
                </div>
            </div>
        `;

        // 회사별로 테이블 생성
        Object.entries(groupedBills).forEach(([company, companyBills]) => {
            if (companyBills.length === 0) return;

            const companyClass = company === '도방에너지' ? 'energy' : 'breeding';
            const companyTotal = companyBills.reduce((sum, bill) => sum + bill.amount, 0);
            
            html += `
                <div class="company-group">
                    <div class="company-group-header">
                        <div class="company-info">
                            <span class="company-tag company-${companyClass}">${company}</span>
                            <span class="group-summary">${companyBills.length}건 • 총 ${this.formatCurrency(companyTotal)}</span>
                        </div>
                        <div class="group-actions">
                            <input type="checkbox" id="selectAll_${company.replace(' ', '')}" 
                                   onchange="manager.toggleCompanySelection('${company}', this.checked)">
                            <label for="selectAll_${company.replace(' ', '')}">전체 선택</label>
                        </div>
                    </div>
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th width="40px">
                                    <input type="checkbox" onclick="event.stopPropagation()">
                                </th>
                                <th>업체명</th>
                                <th>내용</th>
                                <th>금액</th>
                                <th>지급예정일</th>
                                <th>우선순위</th>
                                <th>액션</th>
                            </tr>
                        </thead>
                        <tbody>
            `;

            companyBills.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
            
            companyBills.forEach(bill => {
                const priorityClass = bill.priority.toLowerCase();
                
                html += `
                    <tr data-bill-id="${bill.id}" class="bill-row">
                        <td>
                            <input type="checkbox" class="bill-checkbox" data-bill-id="${bill.id}"
                                   data-company="${company}" onchange="manager.updateBillSelection(${bill.id}, this.checked)">
                        </td>
                        <td>${bill.vendor}</td>
                        <td>${bill.description}</td>
                        <td class="amount">${this.formatCurrency(bill.amount)}</td>
                        <td>${this.formatDate(bill.dueDate)}</td>
                        <td><span class="priority-${priorityClass}">${this.getPriorityText(bill.priority)}</span></td>
                        <td>
                            <button class="btn btn-sm" onclick="manager.showMoveToAccountModal(${bill.id})">배정</button>
                            <button class="btn btn-sm btn-danger" onclick="manager.deleteUnpaidBill(${bill.id})">삭제</button>
                        </td>
                    </tr>
                `;
            });

            html += `
                        </tbody>
                    </table>
                </div>
            `;
        });

        container.innerHTML = html;
        this.updateSelectionCount();
    }

    groupBillsByCompany(bills) {
        const grouped = {
            '도방에너지': [],
            '도방육종': []
        };

        bills.forEach(bill => {
            if (grouped[bill.company]) {
                grouped[bill.company].push(bill);
            }
        });

        return grouped;
    }

    // 선택 관리 기능들
    selectedBills = new Set();

    updateBillSelection(billId, isSelected) {
        if (isSelected) {
            this.selectedBills.add(billId);
        } else {
            this.selectedBills.delete(billId);
        }
        this.updateSelectionCount();
        this.updateRowHighlight(billId, isSelected);
    }

    toggleCompanySelection(company, selectAll) {
        const bills = this.unpaidBills.filter(bill => bill.company === company && bill.status === 'PENDING');
        
        bills.forEach(bill => {
            const checkbox = document.querySelector(`input[data-bill-id="${bill.id}"]`);
            if (checkbox) {
                checkbox.checked = selectAll;
                this.updateBillSelection(bill.id, selectAll);
            }
        });
    }

    clearAllSelections() {
        this.selectedBills.clear();
        document.querySelectorAll('.bill-checkbox').forEach(cb => cb.checked = false);
        document.querySelectorAll('.bill-row').forEach(row => row.classList.remove('selected'));
        this.updateSelectionCount();
    }

    updateSelectionCount() {
        const countEl = document.getElementById('selectedCount');
        if (countEl) {
            const selectedBillsArray = Array.from(this.selectedBills);
            const selectedTotal = selectedBillsArray.reduce((sum, billId) => {
                const bill = this.unpaidBills.find(b => b.id === billId);
                return sum + (bill ? bill.amount : 0);
            }, 0);
            
            countEl.textContent = `선택된 항목: ${this.selectedBills.size}개 (총 ${this.formatCurrency(selectedTotal)})`;
        }
    }

    updateRowHighlight(billId, isSelected) {
        const row = document.querySelector(`tr[data-bill-id="${billId}"]`);
        if (row) {
            if (isSelected) {
                row.classList.add('selected');
            } else {
                row.classList.remove('selected');
            }
        }
    }

    // ================== 통장 선택 및 관리 ==================
    selectAccount(accountId) {
        this.selectedAccount = accountId;
        
        // 통장 카드 상태 업데이트
        document.querySelectorAll('.account-card').forEach(card => {
            card.classList.remove('selected');
        });
        document.querySelector(`[data-account="${accountId}"]`).classList.add('selected');

        // 선택된 통장 관리 영역 표시
        this.showSelectedAccountManagement();
    }

    showSelectedAccountManagement() {
        const account = this.accounts[this.selectedAccount];
        const managementSection = document.getElementById('selectedAccountManagement');
        
        // 섹션 표시
        managementSection.style.display = 'block';
        
        // 통장 정보 업데이트
        document.getElementById('selectedAccountTitle').textContent = 
            `${account.company} - ${account.name}`;
        
        this.updateSelectedAccountInfo();
        
        // 첫 번째 하부 탭 활성화
        this.showSubSection('income-schedule');
    }

    updateSelectedAccountInfo() {
        if (!this.selectedAccount) return;

        const account = this.accounts[this.selectedAccount];
        
        // 현재 잔액 표시
        const balanceEl = document.getElementById('currentBalance');
        balanceEl.textContent = this.formatCurrency(account.balance);
        balanceEl.className = `amount ${account.balance >= 0 ? 'positive' : 'negative'}`;

        // 마이너스 통장인 경우 사용가능 잔액 표시
        const availableInfo = document.getElementById('availableInfo');
        const availableBalance = document.getElementById('availableBalance');
        
        if (account.type === 'MINUS') {
            const available = account.balance + account.creditLimit;
            availableInfo.style.display = 'block';
            availableBalance.textContent = this.formatCurrency(available);
            availableBalance.className = `amount ${available >= 0 ? 'positive' : 'negative'}`;
        } else {
            availableInfo.style.display = 'none';
        }

        // 잔액 입력 필드 업데이트
        document.getElementById('balanceInput').value = account.balance;
    }

    // ================== 하부 섹션 관리 ==================
    showSubSection(subtabId) {
        if (!this.selectedAccount) return;

        // 하부 탭 상태 업데이트
        document.querySelectorAll('.sub-tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelectorAll('.sub-section').forEach(section => {
            section.classList.remove('active');
        });

        // 선택된 탭 활성화
        document.querySelector(`[data-subtab="${subtabId}"]`).classList.add('active');
        document.getElementById(subtabId).classList.add('active');

        // 해당 섹션 데이터 렌더링
        switch(subtabId) {
            case 'income-schedule':
                this.renderIncomeSchedules();
                break;
            case 'expense-schedule':
                this.renderExpenseSchedules();
                break;
            case 'fixed-transactions':
                this.renderFixedTransactions();
                break;
            case 'schedule-table':
                this.renderScheduleTable();
                break;
        }
    }

    // ================== 입금예정 관리 ==================
    addIncomeSchedule() {
        if (!this.selectedAccount) return;

        const form = document.getElementById('incomeScheduleForm');
        const formData = new FormData(form);

        const schedule = {
            id: Date.now(),
            client: formData.get('client'),
            description: formData.get('description'),
            amount: parseFloat(formData.get('amount')),
            date: formData.get('date'),
            notes: formData.get('notes') || '',
            status: 'SCHEDULED',
            createdAt: new Date().toISOString()
        };

        this.accountData[this.selectedAccount].incomeSchedules.push(schedule);
        this.saveData();
        this.renderIncomeSchedules();
        this.updateAccountBalances();
        form.reset();
        
        this.showMessage('입금예정이 추가되었습니다.', 'success');
    }

    renderIncomeSchedules() {
        if (!this.selectedAccount) return;

        const container = document.getElementById('incomeScheduleTable');
        const schedules = this.accountData[this.selectedAccount].incomeSchedules
            .filter(s => s.status === 'SCHEDULED')
            .sort((a, b) => new Date(a.date) - new Date(b.date));

        if (schedules.length === 0) {
            container.innerHTML = '<p class="no-data">등록된 입금예정이 없습니다.</p>';
            return;
        }

        let html = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>고객명</th>
                        <th>내용</th>
                        <th>금액</th>
                        <th>예정일</th>
                        <th>메모</th>
                        <th>액션</th>
                    </tr>
                </thead>
                <tbody>
        `;

        schedules.forEach(schedule => {
            html += `
                <tr>
                    <td>${schedule.client}</td>
                    <td>${schedule.description}</td>
                    <td class="amount">${this.formatCurrency(schedule.amount)}</td>
                    <td>${this.formatDate(schedule.date)}</td>
                    <td>${schedule.notes}</td>
                    <td>
                        <button class="btn btn-sm btn-success" onclick="manager.executeIncomeSchedule(${schedule.id})">실행</button>
                        <button class="btn btn-sm" onclick="manager.editIncomeSchedule(${schedule.id})">수정</button>
                        <button class="btn btn-sm btn-danger" onclick="manager.deleteIncomeSchedule(${schedule.id})">삭제</button>
                    </td>
                </tr>
            `;
        });

        html += '</tbody></table>';
        container.innerHTML = html;
    }

    // ================== 출금예정 관리 ==================
    addExpenseSchedule() {
        if (!this.selectedAccount) return;

        const form = document.getElementById('expenseScheduleForm');
        const formData = new FormData(form);

        const schedule = {
            id: Date.now(),
            vendor: formData.get('vendor'),
            description: formData.get('description'),
            amount: parseFloat(formData.get('amount')),
            date: formData.get('date'),
            method: formData.get('method'),
            notes: formData.get('notes') || '',
            status: 'SCHEDULED',
            createdAt: new Date().toISOString()
        };

        this.accountData[this.selectedAccount].expenseSchedules.push(schedule);
        this.saveData();
        this.renderExpenseSchedules();
        this.updateAccountBalances();
        form.reset();
        
        this.showMessage('출금예정이 추가되었습니다.', 'success');
    }

    renderExpenseSchedules() {
        if (!this.selectedAccount) return;

        const container = document.getElementById('expenseScheduleTable');
        const schedules = this.accountData[this.selectedAccount].expenseSchedules
            .filter(s => s.status === 'SCHEDULED')
            .sort((a, b) => new Date(a.date) - new Date(b.date));

        if (schedules.length === 0) {
            container.innerHTML = '<p class="no-data">등록된 출금예정이 없습니다.</p>';
            return;
        }

        let html = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>업체명</th>
                        <th>내용</th>
                        <th>금액</th>
                        <th>예정일</th>
                        <th>결제방법</th>
                        <th>메모</th>
                        <th>액션</th>
                    </tr>
                </thead>
                <tbody>
        `;

        schedules.forEach(schedule => {
            html += `
                <tr>
                    <td>${schedule.vendor}</td>
                    <td>${schedule.description}</td>
                    <td class="amount">${this.formatCurrency(schedule.amount)}</td>
                    <td>${this.formatDate(schedule.date)}</td>
                    <td>${schedule.method}</td>
                    <td>${schedule.notes}</td>
                    <td>
                        <button class="btn btn-sm btn-success" onclick="manager.executeExpenseSchedule(${schedule.id})">실행</button>
                        <button class="btn btn-sm" onclick="manager.editExpenseSchedule(${schedule.id})">수정</button>
                        <button class="btn btn-sm btn-danger" onclick="manager.deleteExpenseSchedule(${schedule.id})">삭제</button>
                    </td>
                </tr>
            `;
        });

        html += '</tbody></table>';
        container.innerHTML = html;
    }

    // ================== 고정 입출금 관리 ==================
    addFixedIncome() {
        if (!this.selectedAccount) return;

        const form = document.getElementById('fixedIncomeForm');
        const formData = new FormData(form);

        const fixedIncome = {
            id: Date.now(),
            client: formData.get('client'),
            amount: parseFloat(formData.get('amount')),
            day: parseInt(formData.get('day')),
            isActive: true,
            createdAt: new Date().toISOString()
        };

        this.accountData[this.selectedAccount].fixedIncomes.push(fixedIncome);
        this.saveData();
        this.renderFixedTransactions();
        form.reset();
        
        this.showMessage('고정입금이 추가되었습니다.', 'success');
    }

    addFixedExpense() {
        if (!this.selectedAccount) return;

        const form = document.getElementById('fixedExpenseForm');
        const formData = new FormData(form);

        const fixedExpense = {
            id: Date.now(),
            vendor: formData.get('vendor'),
            amount: parseFloat(formData.get('amount')),
            day: parseInt(formData.get('day')),
            isActive: true,
            createdAt: new Date().toISOString()
        };

        this.accountData[this.selectedAccount].fixedExpenses.push(fixedExpense);
        this.saveData();
        this.renderFixedTransactions();
        form.reset();
        
        this.showMessage('고정출금이 추가되었습니다.', 'success');
    }

    renderFixedTransactions() {
        if (!this.selectedAccount) return;

        this.renderFixedIncomes();
        this.renderFixedExpenses();
    }

    renderFixedIncomes() {
        const container = document.getElementById('fixedIncomeTable');
        const fixedIncomes = this.accountData[this.selectedAccount].fixedIncomes
            .filter(f => f.isActive);

        if (fixedIncomes.length === 0) {
            container.innerHTML = '<p class="no-data">등록된 고정입금이 없습니다.</p>';
            return;
        }

        let html = `
            <table class="data-table small">
                <thead>
                    <tr>
                        <th>고객명</th>
                        <th>금액</th>
                        <th>매월 입금일</th>
                        <th>액션</th>
                    </tr>
                </thead>
                <tbody>
        `;

        fixedIncomes.forEach(income => {
            html += `
                <tr>
                    <td>${income.client}</td>
                    <td class="amount">${this.formatCurrency(income.amount)}</td>
                    <td>매월 ${income.day}일</td>
                    <td>
                        <button class="btn btn-sm btn-danger" onclick="manager.deleteFixedIncome(${income.id})">삭제</button>
                    </td>
                </tr>
            `;
        });

        html += '</tbody></table>';
        container.innerHTML = html;
    }

    renderFixedExpenses() {
        const container = document.getElementById('fixedExpenseTable');
        const fixedExpenses = this.accountData[this.selectedAccount].fixedExpenses
            .filter(f => f.isActive);

        if (fixedExpenses.length === 0) {
            container.innerHTML = '<p class="no-data">등록된 고정출금이 없습니다.</p>';
            return;
        }

        let html = `
            <table class="data-table small">
                <thead>
                    <tr>
                        <th>업체명</th>
                        <th>금액</th>
                        <th>매월 출금일</th>
                        <th>액션</th>
                    </tr>
                </thead>
                <tbody>
        `;

        fixedExpenses.forEach(expense => {
            html += `
                <tr>
                    <td>${expense.vendor}</td>
                    <td class="amount">${this.formatCurrency(expense.amount)}</td>
                    <td>매월 ${expense.day}일</td>
                    <td>
                        <button class="btn btn-sm btn-danger" onclick="manager.deleteFixedExpense(${expense.id})">삭제</button>
                    </td>
                </tr>
            `;
        });

        html += '</tbody></table>';
        container.innerHTML = html;
    }

    // ================== 지출입금 예정표 ==================
    renderScheduleTable() {
        if (!this.selectedAccount) return;

        // 현재 월로 기본 설정
        const now = new Date();
        const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        document.getElementById('scheduleMonth').value = currentMonth;

        this.generateScheduleTable();
    }

    // ================== 잔액 관리 ==================
    updateAccountBalances() {
        Object.keys(this.accounts).forEach(accountId => {
            const balance = this.accounts[accountId].balance;
            const balanceEl = document.getElementById(`balance_${accountId}`);
            if (balanceEl) {
                balanceEl.textContent = this.formatCurrency(balance);
                balanceEl.className = `balance-amount ${balance >= 0 ? 'positive' : 'negative'}`;
            }
        });

        // 선택된 통장 정보도 업데이트
        if (this.selectedAccount) {
            this.updateSelectedAccountInfo();
        }
    }

    // ================== 유틸리티 함수들 ==================
    formatCurrency(amount) {
        return new Intl.NumberFormat('ko-KR').format(amount) + '원';
    }

    formatDate(dateString) {
        return new Date(dateString).toLocaleDateString('ko-KR');
    }

    getPriorityText(priority) {
        const map = { 'HIGH': '높음', 'NORMAL': '보통', 'LOW': '낮음' };
        return map[priority] || priority;
    }

    showMessage(message, type = 'info') {
        // 간단한 메시지 표시 (추후 모달로 개선 가능)
        alert(message);
    }

    initDateSelectors() {
        // 고정입출금 일자 선택기 초기화
        const daySelectors = ['fixedIncomeDay', 'fixedExpenseDay'];
        daySelectors.forEach(id => {
            const selector = document.getElementById(id);
            if (selector) {
                for (let i = 1; i <= 31; i++) {
                    const option = document.createElement('option');
                    option.value = i;
                    option.textContent = `${i}일`;
                    selector.appendChild(option);
                }
            }
        });
    }

    // ================== 미수금 배정 기능 ==================
    showMoveToAccountModal(billId) {
        const bill = this.unpaidBills.find(b => b.id === billId);
        if (!bill) return;

        this.showAccountSelectionModal([billId], '미수금 출금예정 배정');
    }

    showBulkMoveModal() {
        if (this.selectedBills.size === 0) {
            alert('배정할 미수금을 선택하세요.');
            return;
        }

        this.showAccountSelectionModal(Array.from(this.selectedBills), '선택된 미수금 일괄 배정');
    }

    showAccountSelectionModal(billIds, title) {
        const selectedBillsData = billIds.map(id => this.unpaidBills.find(b => b.id === id)).filter(b => b);
        
        if (selectedBillsData.length === 0) return;

        const totalAmount = selectedBillsData.reduce((sum, bill) => sum + bill.amount, 0);
        const today = new Date().toISOString().split('T')[0];

        const modalHtml = `
            <div class="modal-overlay" id="accountSelectionModal">
                <div class="modal-dialog">
                    <div class="modal-header">
                        <h3>${title}</h3>
                        <button class="modal-close" onclick="manager.closeModal('accountSelectionModal')">&times;</button>
                    </div>
                    <div class="modal-body">
                        <div class="selected-bills-summary">
                            <h4>배정할 미수금 내역</h4>
                            <div class="bills-list">
                                ${selectedBillsData.map(bill => `
                                    <div class="bill-item">
                                        <span class="company-tag company-${bill.company === '도방에너지' ? 'energy' : 'breeding'}">${bill.company}</span>
                                        <span class="bill-info">${bill.vendor} - ${bill.description}</span>
                                        <span class="bill-amount">${this.formatCurrency(bill.amount)}</span>
                                    </div>
                                `).join('')}
                            </div>
                            <div class="total-summary">
                                <strong>총 ${selectedBillsData.length}건, ${this.formatCurrency(totalAmount)}</strong>
                            </div>
                        </div>

                        <form id="accountSelectionForm">
                            <div class="form-section">
                                <h4>배정 설정</h4>
                                <div class="form-row">
                                    <div class="form-group">
                                        <label for="targetAccount">배정할 통장 선택</label>
                                        <select id="targetAccount" name="targetAccount" required>
                                            <option value="">통장을 선택하세요</option>
                                            ${Object.values(this.accounts).map(account => `
                                                <option value="${account.id}">
                                                    ${account.company} - ${account.name}
                                                    (현재잔액: ${this.formatCurrency(account.balance)})
                                                </option>
                                            `).join('')}
                                        </select>
                                    </div>
                                    <div class="form-group">
                                        <label for="scheduledDate">출금 예정일</label>
                                        <input type="date" id="scheduledDate" name="scheduledDate" value="${today}" required>
                                    </div>
                                </div>
                                <div class="form-row">
                                    <div class="form-group">
                                        <label for="paymentMethod">결제방법</label>
                                        <select id="paymentMethod" name="paymentMethod">
                                            <option value="계좌이체">계좌이체</option>
                                            <option value="현금">현금</option>
                                            <option value="카드">카드</option>
                                            <option value="수표">수표</option>
                                        </select>
                                    </div>
                                    <div class="form-group">
                                        <label for="assignmentNotes">메모</label>
                                        <input type="text" id="assignmentNotes" name="notes" placeholder="배정 관련 메모를 입력하세요">
                                    </div>
                                </div>
                            </div>
                        </form>
                    </div>
                    <div class="modal-footer">
                        <button class="btn btn-primary" onclick="manager.executeAssignToAccount([${billIds.join(',')}])">배정하기</button>
                        <button class="btn btn-secondary" onclick="manager.closeModal('accountSelectionModal')">취소</button>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHtml);
        
        // 잔액 경고 표시
        this.setupAccountBalanceWarning();
    }

    setupAccountBalanceWarning() {
        const targetAccountSelect = document.getElementById('targetAccount');
        const totalAmount = Array.from(this.selectedBills).reduce((sum, billId) => {
            const bill = this.unpaidBills.find(b => b.id === billId);
            return sum + (bill ? bill.amount : 0);
        }, 0);

        if (targetAccountSelect) {
            targetAccountSelect.addEventListener('change', () => {
                const selectedAccountId = targetAccountSelect.value;
                if (selectedAccountId) {
                    const account = this.accounts[selectedAccountId];
                    const availableBalance = account.type === 'MINUS' 
                        ? account.balance + account.creditLimit 
                        : account.balance;
                    
                    // 기존 경고 제거
                    const existingWarning = document.querySelector('.balance-warning');
                    if (existingWarning) {
                        existingWarning.remove();
                    }

                    // 잔액 부족 경고
                    if (totalAmount > availableBalance) {
                        const warning = document.createElement('div');
                        warning.className = 'balance-warning alert alert-danger';
                        warning.innerHTML = `
                            <strong>⚠️ 잔액 부족</strong><br>
                            배정 금액: ${this.formatCurrency(totalAmount)}<br>
                            사용가능 잔액: ${this.formatCurrency(availableBalance)}<br>
                            부족 금액: ${this.formatCurrency(totalAmount - availableBalance)}
                        `;
                        targetAccountSelect.parentNode.appendChild(warning);
                    }
                }
            });
        }
    }

    executeAssignToAccount(billIds) {
        const form = document.getElementById('accountSelectionForm');
        const formData = new FormData(form);
        
        const targetAccountId = formData.get('targetAccount');
        const scheduledDate = formData.get('scheduledDate');
        const paymentMethod = formData.get('paymentMethod');
        const notes = formData.get('notes');

        if (!targetAccountId || !scheduledDate) {
            alert('통장과 예정일을 선택하세요.');
            return;
        }

        // 선택된 미수금들을 출금예정으로 변환
        billIds.forEach(billId => {
            const bill = this.unpaidBills.find(b => b.id === billId);
            if (bill && bill.status === 'PENDING') {
                // 출금예정에 추가
                const expenseSchedule = {
                    id: Date.now() + Math.random(), // 고유 ID 생성
                    vendor: bill.vendor,
                    description: bill.description + ' (미수금 배정)',
                    amount: bill.amount,
                    date: scheduledDate,
                    method: paymentMethod,
                    notes: notes + ` [미수금 ID: ${billId}]`,
                    status: 'SCHEDULED',
                    originalBillId: billId, // 원래 미수금 ID 보존
                    createdAt: new Date().toISOString()
                };

                this.accountData[targetAccountId].expenseSchedules.push(expenseSchedule);

                // 미수금 상태 변경
                bill.status = 'ASSIGNED';
                bill.assignedToAccount = targetAccountId;
                bill.assignedDate = scheduledDate;
                bill.assignedAt = new Date().toISOString();
            }
        });

        // 데이터 저장 및 UI 업데이트
        this.saveData();
        this.renderUnpaidBills();
        this.updateAccountBalances();
        this.clearAllSelections();
        this.closeModal('accountSelectionModal');

        // 해당 통장이 선택되어 있으면 출금예정 목록 새로고침
        if (this.selectedAccount === targetAccountId) {
            this.renderExpenseSchedules();
        }

        this.showMessage(`${billIds.length}개 미수금이 ${this.accounts[targetAccountId].company} ${this.accounts[targetAccountId].name}의 출금예정으로 배정되었습니다.`, 'success');
    }

    // 일괄 삭제 기능
    bulkDeleteUnpaidBills() {
        if (this.selectedBills.size === 0) {
            alert('삭제할 미수금을 선택하세요.');
            return;
        }

        if (confirm(`선택된 ${this.selectedBills.size}개 미수금을 삭제하시겠습니까?`)) {
            const billIds = Array.from(this.selectedBills);
            this.unpaidBills = this.unpaidBills.filter(bill => !billIds.includes(bill.id));
            this.selectedBills.clear();
            this.saveData();
            this.renderUnpaidBills();
            this.showMessage(`${billIds.length}개 미수금이 삭제되었습니다.`, 'success');
        }
    }

    // 모달 관리
    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.remove();
        }
    }

    // ================== 삭제 함수들 ==================
    deleteUnpaidBill(id) {
        if (confirm('미지급금을 삭제하시겠습니까?')) {
            this.unpaidBills = this.unpaidBills.filter(bill => bill.id !== id);
            this.saveData();
            this.renderUnpaidBills();
            this.showMessage('미지급금이 삭제되었습니다.', 'success');
        }
    }

    deleteIncomeSchedule(id) {
        if (confirm('입금예정을 삭제하시겠습니까?')) {
            this.accountData[this.selectedAccount].incomeSchedules = 
                this.accountData[this.selectedAccount].incomeSchedules.filter(s => s.id !== id);
            this.saveData();
            this.renderIncomeSchedules();
            this.updateAccountBalances();
            this.showMessage('입금예정이 삭제되었습니다.', 'success');
        }
    }

    deleteExpenseSchedule(id) {
        if (confirm('출금예정을 삭제하시겠습니까?')) {
            this.accountData[this.selectedAccount].expenseSchedules = 
                this.accountData[this.selectedAccount].expenseSchedules.filter(s => s.id !== id);
            this.saveData();
            this.renderExpenseSchedules();
            this.updateAccountBalances();
            this.showMessage('출금예정이 삭제되었습니다.', 'success');
        }
    }

    deleteFixedIncome(id) {
        if (confirm('고정입금을 삭제하시겠습니까?')) {
            this.accountData[this.selectedAccount].fixedIncomes = 
                this.accountData[this.selectedAccount].fixedIncomes.filter(f => f.id !== id);
            this.saveData();
            this.renderFixedTransactions();
            this.showMessage('고정입금이 삭제되었습니다.', 'success');
        }
    }

    deleteFixedExpense(id) {
        if (confirm('고정출금을 삭제하시겠습니까?')) {
            this.accountData[this.selectedAccount].fixedExpenses = 
                this.accountData[this.selectedAccount].fixedExpenses.filter(f => f.id !== id);
            this.saveData();
            this.renderFixedTransactions();
            this.showMessage('고정출금이 삭제되었습니다.', 'success');
        }
    }

    // ================== 데이터 내보내기/가져오기 ==================
    exportData() {
        try {
            const data = {
                accounts: this.accounts,
                unpaidBills: this.unpaidBills,
                accountData: this.accountData,
                exportDate: new Date().toISOString(),
                version: '1.0'
            };
            
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            
            const fileName = `도방입출금관리_백업_${new Date().toISOString().split('T')[0]}.json`;
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            this.showMessage('데이터 내보내기가 완료되었습니다.', 'success');
        } catch (error) {
            console.error('데이터 내보내기 실패:', error);
            alert('데이터 내보내기에 실패했습니다.');
        }
    }

    importData(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                
                // 데이터 유효성 검사
                if (!data.accounts || !data.accountData) {
                    throw new Error('올바르지 않은 데이터 형식입니다.');
                }
                
                // 데이터 복원
                this.accounts = data.accounts;
                this.unpaidBills = data.unpaidBills || [];
                this.accountData = data.accountData;
                
                this.saveData();
                this.renderUnpaidBills();
                this.updateAccountBalances();
                
                this.showMessage('데이터 가져오기가 완료되었습니다.', 'success');
                window.location.reload(); // 전체 새로고침
            } catch (error) {
                console.error('데이터 가져오기 실패:', error);
                alert('데이터 가져오기에 실패했습니다. 올바른 백업 파일인지 확인하세요.');
            }
        };
        reader.readAsText(file);
    }

    // 백업 복원
    restoreFromBackup(backupIndex = 0) {
        try {
            const backups = JSON.parse(localStorage.getItem('dobangExpenseManager_backups') || '[]');
            
            if (backups.length === 0) {
                alert('사용 가능한 백업이 없습니다.');
                return;
            }
            
            if (backupIndex >= backups.length) {
                alert('해당 백업이 존재하지 않습니다.');
                return;
            }
            
            const backup = backups[backupIndex];
            this.accounts = backup.accounts;
            this.unpaidBills = backup.unpaidBills || [];
            this.accountData = backup.accountData;
            
            this.saveData();
            this.renderUnpaidBills();
            this.updateAccountBalances();
            
            const backupDate = new Date(backup.backupDate).toLocaleString();
            this.showMessage(`${backupDate} 백업으로 복원되었습니다.`, 'success');
        } catch (error) {
            console.error('백업 복원 실패:', error);
            alert('백업 복원에 실패했습니다.');
        }
    }
}

// 전역 함수들
function updateAccountBalance() {
    if (!manager.selectedAccount) return;

    const newBalance = parseFloat(document.getElementById('balanceInput').value);
    if (isNaN(newBalance)) {
        alert('올바른 금액을 입력하세요.');
        return;
    }

    manager.accounts[manager.selectedAccount].balance = newBalance;
    manager.saveData();
    manager.updateAccountBalances();
    manager.showMessage('잔액이 업데이트되었습니다.', 'success');
}

function generateScheduleTable() {
    if (!manager.selectedAccount) return;

    const monthInput = document.getElementById('scheduleMonth').value;
    if (!monthInput) {
        alert('조회할 월을 선택하세요.');
        return;
    }

    // 선택된 월의 모든 예정표 데이터 수집 및 표시
    const [year, month] = monthInput.split('-');
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);

    // 해당 월의 입금/출금 예정 필터링
    const accountData = manager.accountData[manager.selectedAccount];
    
    const incomes = accountData.incomeSchedules.filter(s => {
        const date = new Date(s.date);
        return date >= startDate && date <= endDate && s.status === 'SCHEDULED';
    });

    const expenses = accountData.expenseSchedules.filter(s => {
        const date = new Date(s.date);
        return date >= startDate && date <= endDate && s.status === 'SCHEDULED';
    });

    // 고정 입출금도 해당 월에 추가
    const fixedIncomes = accountData.fixedIncomes.filter(f => f.isActive);
    const fixedExpenses = accountData.fixedExpenses.filter(f => f.isActive);

    // 고정 입출금을 해당 월 일정으로 변환
    fixedIncomes.forEach(fixed => {
        const day = Math.min(fixed.day, endDate.getDate()); // 해당 월의 마지막 날보다 크면 조정
        incomes.push({
            id: `fixed_income_${fixed.id}`,
            client: fixed.client + ' (고정)',
            description: '고정입금',
            amount: fixed.amount,
            date: `${year}-${month.padStart(2, '0')}-${String(day).padStart(2, '0')}`,
            notes: '고정입금',
            status: 'SCHEDULED'
        });
    });

    fixedExpenses.forEach(fixed => {
        const day = Math.min(fixed.day, endDate.getDate());
        expenses.push({
            id: `fixed_expense_${fixed.id}`,
            vendor: fixed.vendor + ' (고정)',
            description: '고정출금',
            amount: fixed.amount,
            date: `${year}-${month.padStart(2, '0')}-${String(day).padStart(2, '0')}`,
            notes: '고정출금',
            status: 'SCHEDULED'
        });
    });

    // 요약 정보 업데이트
    const totalIncome = incomes.reduce((sum, item) => sum + item.amount, 0);
    const totalExpense = expenses.reduce((sum, item) => sum + item.amount, 0);
    const projectedBalance = manager.accounts[manager.selectedAccount].balance + totalIncome - totalExpense;

    document.getElementById('totalIncomeScheduled').textContent = manager.formatCurrency(totalIncome);
    document.getElementById('totalExpenseScheduled').textContent = manager.formatCurrency(totalExpense);
    document.getElementById('projectedBalance').textContent = manager.formatCurrency(projectedBalance);
    document.getElementById('projectedBalance').className = `amount ${projectedBalance >= 0 ? 'positive' : 'negative'}`;

    // 예정표 테이블 생성
    const allTransactions = [...incomes.map(item => ({ ...item, type: 'INCOME' })), 
                            ...expenses.map(item => ({ ...item, type: 'EXPENSE' }))];
    
    allTransactions.sort((a, b) => new Date(a.date) - new Date(b.date));

    const container = document.getElementById('scheduleTable');
    
    if (allTransactions.length === 0) {
        container.innerHTML = '<p class="no-data">해당 월의 예정된 거래가 없습니다.</p>';
        return;
    }

    let html = `
        <table class="data-table">
            <thead>
                <tr>
                    <th>날짜</th>
                    <th>구분</th>
                    <th>상대방</th>
                    <th>내용</th>
                    <th>입금</th>
                    <th>출금</th>
                    <th>메모</th>
                </tr>
            </thead>
            <tbody>
    `;

    let runningBalance = manager.accounts[manager.selectedAccount].balance;

    allTransactions.forEach(transaction => {
        const isIncome = transaction.type === 'INCOME';
        if (isIncome) {
            runningBalance += transaction.amount;
        } else {
            runningBalance -= transaction.amount;
        }

        html += `
            <tr>
                <td>${manager.formatDate(transaction.date)}</td>
                <td><span class="transaction-type ${isIncome ? 'income' : 'expense'}">${isIncome ? '입금' : '출금'}</span></td>
                <td>${isIncome ? transaction.client : transaction.vendor}</td>
                <td>${transaction.description}</td>
                <td class="amount">${isIncome ? manager.formatCurrency(transaction.amount) : ''}</td>
                <td class="amount">${!isIncome ? manager.formatCurrency(transaction.amount) : ''}</td>
                <td>${transaction.notes || ''}</td>
            </tr>
        `;
    });

    html += '</tbody></table>';
    container.innerHTML = html;
}

// 전역 변수로 매니저 인스턴스 생성
let manager;

// DOM 로드 완료 후 초기화
document.addEventListener('DOMContentLoaded', () => {
    manager = new IndependentAccountManager();
});