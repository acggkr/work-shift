'use client';

import React, { useState, useMemo, useEffect } from 'react';
import * as XLSX from 'xlsx';

type StaffMember = { id: number; name: string; role: string; shifts: string[] };
type ExtraTable = { id: number; name: string; staffList: StaffMember[]; notes: Record<number, string> };

export default function Home() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [dayNotes, setDayNotes] = useState<Record<number, string>>({});

  const daysInMonth = useMemo(() => {
    const count = new Date(year, month, 0).getDate();
    return Array.from({ length: count }, (_, i) => i + 1);
  }, [year, month]);

  const getDayOfWeek = (day: number) => {
    const weeks = ['日', '月', '火', '水', '木', '金', '土'];
    return weeks[new Date(year, month - 1, day).getDay()];
  };

  const SHIFT_OPTIONS = [
    { code: '休', label: '休み', color: 'bg-gray-100 text-gray-400' },
    { code: '希', label: '希望休', display: '休', color: 'bg-red-200 text-red-700' },
    { code: '早', label: '早番', color: 'bg-orange-100 text-orange-600' },
    { code: '日', label: '日勤', color: 'bg-blue-100 text-blue-600' },
    { code: '遅', label: '遅番', color: 'bg-yellow-100 text-yellow-700' },
    { code: '夜', label: '夜勤', color: 'bg-red-100 text-red-600' },
    { code: 'J', label: '07:00~14:00', color: 'bg-orange-100 text-orange-600' },
    { code: 'F', label: '09:00~16:00', color: 'bg-orange-100 text-orange-600' },
    { code: 'G', label: '11:00~18:00', color: 'bg-orange-100 text-orange-600' },
    { code: 'H', label: '07:00~16:00', color: 'bg-blue-100 text-blue-600' },
    { code: 'N', label: '09:00~18:00', color: 'bg-blue-100 text-blue-600' },
    { code: 'L', label: '11:00~20:00', color: 'bg-blue-100 text-blue-600' },
    { code: 'D', label: '14:00~18:00', color: 'bg-purple-100 text-purple-600' },
    { code: 'E', label: '16:00~20:00', color: 'bg-purple-100 text-purple-600' },
    { code: 'V', label: '夜勤1', color: 'bg-red-100 text-red-600' },
    { code: 'W', label: '夜勤2', color: 'bg-red-100 text-red-600' },
    { code: '+1', label: '追加1', color: 'bg-green-100 text-green-700' },
    { code: '+2', label: '追加2', color: 'bg-green-100 text-green-700' },
    { code: '+3', label: '追加3', color: 'bg-green-100 text-green-700' },
    { code: '+4', label: '追加4', color: 'bg-green-100 text-green-700' },
  ];

  const getShiftColor = (code: string) => {
    const base = code.replace(/\+\d$/, '');
    return SHIFT_OPTIONS.find(o => o.code === base)?.color ?? 'bg-gray-200 text-gray-500';
  };

  // display 필드가 있으면 그것을 셀에 표시 (예: 希 → 休)
  const getShiftDisplay = (code: string) => {
    const base = code.replace(/\+\d$/, '');
    const opt = SHIFT_OPTIONS.find(o => o.code === base);
    const shown = opt?.display ?? base;
    return code !== base ? shown + code.slice(base.length) : shown;
  };

  const EARLY_CODES = new Set(['早', 'J', 'F', 'G']);
  const DAY_CODES = new Set(['日', 'H', 'N', 'L']);
  const HALF_CODES = new Set(['遅', 'D', 'E']);
  const NIGHT_CODES = new Set(['夜', 'V', 'W']);
  const EXTRA_CODES = new Set(['+1', '+2', '+3', '+4']);

  const [staffList, setStaffList] = useState<StaffMember[]>([
    { id: 1, name: '田中太郎', role: 'チーム長', shifts: Array(31).fill('休') },
    { id: 2, name: '鈴木花子', role: '介護士', shifts: Array(31).fill('休') },
    { id: 3, name: '佐藤次郎', role: '介護士', shifts: Array(31).fill('休') },
  ]);

  const [showStats, setShowStats] = useState(false);
  const [selectedShift, setSelectedShift] = useState<string | null>(null);
  // Fix 1: 추가 근무표는 각자 독립적인 staffList를 가짐
  const [extraTables, setExtraTables] = useState<ExtraTable[]>([]);
  const [leftHeaderName, setLeftHeaderName] = useState('勤務表1');

  const changeLeftHeaderName = () => {
    const name = prompt('左上のテキストを入力してください', leftHeaderName);
    if (name) setLeftHeaderName(name);
  };

  const addExtraTable = () => {
    const name = prompt('追加勤務表の名前を入力してください', `追加勤務表${extraTables.length + 1}`) ?? `追加勤務表${extraTables.length + 1}`;
    setExtraTables(prev => [...prev, { id: Date.now(), name, staffList: [], notes: {} }]);
  };
  const removeExtraTable = (id: number) => setExtraTables(prev => prev.filter(t => t.id !== id));

  const updateExtraNote = (tableId: number, day: number, value: string) => {
    setExtraTables(prev => prev.map(t =>
      t.id !== tableId ? t : { ...t, notes: { ...t.notes, [day]: value } }
    ));
  };

  const addExtraStaff = (tableId: number) => {
    const newName = prompt("追加する職員の氏名を入力してください。");
    if (!newName) return;
    setExtraTables(prev => prev.map(t =>
      t.id !== tableId ? t : {
        ...t,
        staffList: [...t.staffList, { id: Date.now(), name: newName, role: '介護士', shifts: Array(31).fill('休') }]
      }
    ));
  };

  const deleteExtraStaff = (tableId: number, staffId: number) => {
    if (!confirm('本当に削除しますか？')) return;
    setExtraTables(prev => prev.map(t =>
      t.id !== tableId ? t : { ...t, staffList: t.staffList.filter(s => s.id !== staffId) }
    ));
  };

  // Fix 2: 추가 근무표도 공유 selectedShift로 시프트 입력
  const toggleExtraShift = (tableId: number, staffId: number, dayIdx: number) => {
    if (!selectedShift) return;
    setExtraTables(prev => prev.map(t => {
      if (t.id !== tableId) return t;
      return {
        ...t,
        staffList: t.staffList.map(staff => {
          if (staff.id !== staffId) return staff;
          const newShifts = [...staff.shifts];
          if (EXTRA_CODES.has(selectedShift)) {
            const base = newShifts[dayIdx].replace(/\+\d$/, '');
            if (base !== '休') newShifts[dayIdx] = base + selectedShift;
          } else {
            newShifts[dayIdx] = selectedShift;
          }
          return { ...staff, shifts: newShifts };
        })
      };
    }));
    setSelectedShift(null);
  };

  useEffect(() => {
    localStorage.setItem(`notes-${year}-${month}`, JSON.stringify(dayNotes));
  }, [dayNotes, year, month]);

  useEffect(() => {
    const saved = localStorage.getItem(`notes-${year}-${month}`);
    setDayNotes(saved ? JSON.parse(saved) : {});
  }, [year, month]);

  const dailyStats = useMemo(() => {
    return daysInMonth.map((_, dayIdx) => {
      const stats = { '早番': 0, '日番': 0, '半勤': 0, '夜勤': 0, '追加': 0, '休み': 0 };
      staffList.forEach(staff => {
        const shift = staff.shifts[dayIdx];
        const base = shift.replace(/\+\d$/, '');
        if (EARLY_CODES.has(base)) stats['早番']++;
        else if (DAY_CODES.has(base)) stats['日番']++;
        else if (HALF_CODES.has(base)) stats['半勤']++;
        else if (NIGHT_CODES.has(base)) stats['夜勤']++;
        else if (EXTRA_CODES.has(shift)) stats['追加']++;
        else stats['休み']++;
      });
      return stats;
    });
  }, [staffList, daysInMonth]);

  const addStaffRow = () => {
    const newName = prompt("追加する職員の氏名を入力してください。");
    if (!newName) return;
    setStaffList(prev => [...prev, { id: Date.now(), name: newName, role: '介護士', shifts: Array(31).fill('休') }]);
  };

  const deleteStaff = (id: number) => {
    if (confirm('本当に削除しますか？')) setStaffList(prev => prev.filter(s => s.id !== id));
  };

  const toggleShift = (staffId: number, dayIdx: number) => {
    if (!selectedShift) return;
    setStaffList(prev => prev.map(staff => {
      if (staff.id !== staffId) return staff;
      const newShifts = [...staff.shifts];
      if (EXTRA_CODES.has(selectedShift)) {
        const base = newShifts[dayIdx].replace(/\+\d$/, '');
        if (base !== '休') newShifts[dayIdx] = base + selectedShift;
      } else {
        newShifts[dayIdx] = selectedShift;
      }
      return { ...staff, shifts: newShifts };
    }));
    setSelectedShift(null);
  };

  const runAutoAssignment = () => {
    const dayCount = daysInMonth.length;
    let newList = staffList.map(s => ({ ...s, shifts: Array(31).fill('休'), nightCount: 0 }));
    for (let d = 0; d < dayCount; d++) {
      let assigned = 0;
      const shuffled = [...newList].sort(() => Math.random() - 0.5);
      shuffled.forEach(s => {
        const idx = newList.findIndex(os => os.id === s.id);
        if (d > 0 && NIGHT_CODES.has(newList[idx].shifts[d - 1])) return;
        if (assigned < 2) {
          const types = ['J', 'N', 'V'];
          let shift = types[Math.floor(Math.random() * 3)];
          if (shift === 'V' && newList[idx].nightCount >= 5) shift = 'N';
          if (shift === 'V') newList[idx].nightCount++;
          newList[idx].shifts[d] = shift;
          assigned++;
        }
      });
    }
    setStaffList(newList.map(({ nightCount, ...rest }) => rest));
  };

  const downloadExcel = () => {
    const data = staffList.map(s => {
      const row: Record<string, string> = { '氏名': s.name };
      daysInMonth.forEach((day, i) => { row[`${day}日`] = s.shifts[i]; });
      return row;
    });
    const notesRow: Record<string, string> = { '氏名': 'メモ' };
    daysInMonth.forEach(day => { notesRow[`${day}日`] = dayNotes[day] || ''; });
    data.push(notesRow);
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "勤務表");
    XLSX.writeFile(wb, "schedule.xlsx");
  };

  // Fix 4: 대각선 헤더 셀 — SVG 대각선 + 코너 텍스트로 명확하게
  const DiagonalHeader = ({ topLeft, bottomRight, onEdit }: { topLeft: string; bottomRight: string; onEdit?: () => void }) => (
    <th className="name-col sticky left-0 z-20 border-r bg-blue-50 relative min-w-[110px] h-14">
      <svg className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
        <line x1="0" y1="0" x2="100%" y2="100%" stroke="#94a3b8" strokeWidth="1" />
      </svg>
      <div className="absolute top-1 left-2 flex items-center gap-1">
        <span className="text-xs font-bold text-blue-900 leading-none">{topLeft}</span>
        {onEdit && (
          <button
            onClick={onEdit}
            className="w-4 h-4 text-[9px] leading-none rounded-full bg-gray-200 hover:bg-gray-300 text-gray-600 flex items-center justify-center"
          >✎</button>
        )}
      </div>
      <div className="absolute bottom-1 right-2 text-xs text-gray-500 leading-none">{bottomRight}</div>
    </th>
  );

  // Fix 2: 근무선택바 공통 컴포넌트
  const ShiftSelector = () => (
    <div className="mt-4 p-4 bg-gray-100 rounded-xl print:hidden">
      <h3 className="text-lg font-bold mb-2">勤務選択</h3>
      <div className="flex flex-wrap gap-1 mb-2">
        {'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(letter => (
          <button
            key={letter}
            onClick={() => setSelectedShift(letter)}
            className={`px-2 py-1 text-xs rounded border ${selectedShift === letter ? 'bg-blue-600 text-white' : 'bg-white hover:bg-gray-200'}`}
          >
            {letter}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {SHIFT_OPTIONS.filter(opt => !opt.code.match(/^[A-Z]$/)).map(opt => (
          <button
            key={opt.code}
            onClick={() => setSelectedShift(opt.code)}
            className={`px-2 py-1 text-sm rounded border font-bold transition-all ${
              selectedShift === opt.code ? 'ring-2 ring-blue-500 ' + opt.color : opt.color + ' hover:opacity-80'
            }`}
          >
            {opt.display ?? opt.code}
          </button>
        ))}
      </div>
      {selectedShift && (
        <p className="mt-2 text-sm text-blue-600">選択中: <strong>{selectedShift}</strong> — 勤務表のセルをクリックしてください</p>
      )}
    </div>
  );

  return (
    <>
      {/* Fix 3: 인쇄용 CSS — 메모 input은 텍스트만 표시, 빈 셀은 공백 */}
      <style>{`
        @media print {
          /* A4 가로, 여백 최소화 */
          @page { size: A4 landscape; margin: 8mm; }

          .print\\:hidden { display: none !important; }

          /* 메모셀: input 숨기고 텍스트만 표시 */
          .memo-cell input { display: none !important; }
          .memo-cell .memo-text { display: block !important; }
          .memo-cell:not(.has-note) {
            border: none !important;
            padding: 0 !important;
            width: 0 !important;
            min-width: 0 !important;
          }

          /* 테이블 레이아웃 고정 */
          table { table-layout: fixed !important; width: 100% !important; }

          /* 이름 열: 약 22mm */
          .name-col {
            width: 22mm !important;
            min-width: 22mm !important;
            max-width: 22mm !important;
            padding: 1mm 2mm !important;
            font-size: 7pt !important;
          }

          /* 날짜·요일 헤더 열: 약 8mm */
          .date-header {
            width: 8mm !important;
            min-width: 8mm !important;
            max-width: 8mm !important;
            padding: 0.5mm 0 !important;
            font-size: 6pt !important;
            text-align: center !important;
          }

          /* 근무 셀: 약 8mm × 8mm */
          .shift-cell {
            width: 8mm !important;
            min-width: 8mm !important;
            max-width: 8mm !important;
            height: 8mm !important;
            padding: 0.5mm !important;
          }
          .shift-cell > div {
            width: 7mm !important;
            height: 7mm !important;
            min-width: 0 !important;
            font-size: 6pt !important;
            border-radius: 1mm !important;
            margin: 0 auto !important;
            box-shadow: none !important;
          }
        }
      `}</style>

      <div className="p-8 bg-gray-50 min-h-screen text-black font-sans">
        <div className="max-w-[95%] mx-auto bg-white shadow-xl rounded-xl p-6 border border-gray-200">
          <div className="flex justify-between items-center mb-8 pb-4 border-b-2 border-blue-50 print:hidden">
            <div className="flex flex-col gap-1">
              <h1 className="text-3xl font-black text-blue-900 flex items-center gap-3">
                <span>🏥 {year}年 {month}月 勤務表管理</span>
                <div className="flex gap-1 ml-4">
                  <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="px-2 py-1 text-sm border rounded">
                    {[2023, 2024, 2025, 2026].map(y => <option key={y} value={y}>{y}年</option>)}
                  </select>
                  <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="px-2 py-1 text-sm border rounded">
                    {Array.from({ length: 12 }, (_, i) => i + 1).map(m => <option key={m} value={m}>{m}月</option>)}
                  </select>
                </div>
              </h1>
              <p className="text-gray-500 text-sm font-medium">グループホームユニットA - {staffList.length}名在籍中</p>
            </div>
            <div className="flex gap-2">
              <button onClick={runAutoAssignment} className="bg-green-600 text-white px-3 py-1.5 rounded-full hover:bg-green-700 font-bold shadow-sm transition-all active:scale-95 text-xs">自動</button>
              <button onClick={addExtraTable} className="bg-indigo-600 text-white px-3 py-1.5 rounded-full hover:bg-indigo-700 font-bold shadow-sm transition-all active:scale-95 text-xs">追加勤務表</button>
              <button onClick={downloadExcel} className="bg-slate-800 text-white px-3 py-1.5 rounded-full hover:bg-slate-900 font-bold shadow-sm transition-all active:scale-95 text-xs">Excel</button>
              <button onClick={() => setShowStats(prev => !prev)} className="bg-blue-600 text-white px-3 py-1.5 rounded-full hover:bg-blue-700 font-bold shadow-sm transition-all active:scale-95 text-xs">
                {showStats ? '合計非表示' : '合計表示'}
              </button>
            </div>
          </div>

          <div className="mb-4 flex items-center gap-2 print:hidden">
            <div className="px-3 py-1 rounded-lg bg-gray-100 border border-gray-300 flex items-center gap-2">
              <span className="text-sm font-bold">{leftHeaderName}</span>
              <button onClick={changeLeftHeaderName} className="w-5 h-5 text-xs leading-4 rounded-full bg-gray-200 hover:bg-gray-300 text-gray-700 flex items-center justify-center">✎</button>
            </div>
          </div>

          {/* 메인 근무표 */}
          <div className="overflow-x-auto border-2 border-gray-100 rounded-xl shadow-inner">
            <table className="min-w-full border-collapse">
              <thead>
                {/* Fix 3: 메모행 input — 인쇄시 텍스트만 */}
                <tr className="bg-yellow-50 border-b">
                  <th className="p-2 sticky left-0 bg-yellow-50 z-20 border-r font-bold text-gray-600">メモ</th>
                  {daysInMonth.map(day => (
                    <td key={day} className={`p-1 border-r memo-cell${dayNotes[day] ? ' has-note' : ''}`}>
                      <input
                        type="text"
                        value={dayNotes[day] || ''}
                        onChange={(e) => setDayNotes(prev => ({ ...prev, [day]: e.target.value }))}
                        className="w-full text-xs p-1 border rounded"
                        placeholder="行事/会議など"
                      />
                      <span className="memo-text hidden text-xs font-medium">{dayNotes[day]}</span>
                    </td>
                  ))}
                </tr>
                <tr className="bg-slate-50 border-b">
                  <th className="p-3 sticky left-0 bg-slate-50 z-20 border-r font-bold text-gray-500">曜日</th>
                  {daysInMonth.map(day => {
                    const dow = getDayOfWeek(day);
                    const color = dow === '日' ? 'text-red-500' : dow === '土' ? 'text-blue-500' : 'text-gray-400';
                    return <th key={day} className={`date-header p-2 text-xs font-black ${color} border-r`}>{dow}</th>;
                  })}
                </tr>
                <tr className="bg-blue-50 text-blue-900 font-bold border-b">
                  {/* Fix 4: SVG 대각선 헤더 */}
                  <DiagonalHeader topLeft={leftHeaderName} bottomRight="日付" onEdit={changeLeftHeaderName} />
                  {daysInMonth.map(day => (
                    <th key={day} className="date-header p-2 min-w-[50px] text-center border-r">{day}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {staffList.map(staff => (
                  <tr key={staff.id} className="hover:bg-blue-50 group transition-all">
                    <td className="name-col p-4 font-bold sticky left-0 bg-white z-10 border-r border-b flex justify-between items-center shadow-[4px_0_8px_-4px_rgba(0,0,0,0.1)]">
                      <span>{staff.name}</span>
                      <button onClick={() => deleteStaff(staff.id)} className="text-red-300 opacity-0 group-hover:opacity-100 hover:text-red-600 text-[10px] transition-all print:hidden">削除</button>
                    </td>
                    {daysInMonth.map((_, idx) => (
                      <td key={idx} className="shift-cell p-1.5 text-center border-r border-b hover:bg-white cursor-pointer" onClick={() => toggleShift(staff.id, idx)}>
                        <div className={`w-10 h-10 flex items-center justify-center rounded-lg font-black mx-auto transition-all shadow-sm text-xs ${getShiftColor(staff.shifts[idx])}`}>{getShiftDisplay(staff.shifts[idx])}</div>
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="cursor-pointer group print:hidden" onClick={addStaffRow}>
                  <td className="p-4 bg-white sticky left-0 z-10 border-r border-b text-center">
                    <div className="w-10 h-10 flex items-center justify-center rounded-full bg-blue-600 text-white mx-auto shadow-lg group-hover:scale-110 transition-transform font-bold text-2xl">+</div>
                  </td>
                  <td colSpan={daysInMonth.length} className="bg-gray-50 border-b group-hover:bg-gray-100 transition-colors"></td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 근무 선택바 (메인 + 추가 근무표 공유) */}
          <ShiftSelector />

          {/* 합계 */}
          {showStats && (
            <div className="mt-4 p-4 bg-white border border-gray-200 rounded-xl shadow-sm print:hidden">
              <h2 className="text-lg font-bold text-gray-800 mb-3">現場人員合計</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="p-2 border">日付</th>
                      <th className="p-2 border text-orange-600">早番</th>
                      <th className="p-2 border text-blue-600">日番</th>
                      <th className="p-2 border text-yellow-700">半勤</th>
                      <th className="p-2 border text-red-600">夜勤</th>
                      <th className="p-2 border text-green-700">追加</th>
                      <th className="p-2 border text-gray-500">休み</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dailyStats.map((stat, i) => (
                      <tr key={i} className="hover:bg-gray-50">
                        <td className="p-2 border text-center font-bold">{i + 1}</td>
                        <td className="p-2 border text-center text-orange-600">{stat['早番']}</td>
                        <td className="p-2 border text-center text-blue-600">{stat['日番']}</td>
                        <td className="p-2 border text-center text-yellow-700">{stat['半勤']}</td>
                        <td className="p-2 border text-center text-red-600">{stat['夜勤']}</td>
                        <td className="p-2 border text-center text-green-700">{stat['追加']}</td>
                        <td className="p-2 border text-center text-gray-500">{stat['休み']}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Fix 1 & 2: 추가 근무표 — 독립 staffList + 공유 근무선택바 */}
          {extraTables.map((table) => (
            <div key={table.id} className="mt-8 p-4 bg-white border border-gray-200 rounded-xl shadow-sm relative">
              <button
                onClick={() => removeExtraTable(table.id)}
                className="absolute top-3 right-3 w-6 h-6 text-white bg-red-500 rounded-full hover:bg-red-600 print:hidden"
              >X</button>
              <h2 className="text-lg font-bold text-gray-800 mb-3">{table.name}</h2>
              <div className="overflow-x-auto border-2 border-gray-100 rounded-xl shadow-inner">
                <table className="min-w-full border-collapse">
                  <thead>
                    <tr className="bg-yellow-50 border-b">
                      <th className="p-2 sticky left-0 bg-yellow-50 z-20 border-r font-bold text-gray-600">メモ</th>
                      {daysInMonth.map(day => (
                        <td key={day} className={`p-1 border-r memo-cell${table.notes[day] ? ' has-note' : ''}`}>
                          <input
                            type="text"
                            value={table.notes[day] || ''}
                            onChange={(e) => updateExtraNote(table.id, day, e.target.value)}
                            className="w-full text-xs p-1 border rounded"
                            placeholder="行事/会議など"
                          />
                          <span className="memo-text hidden text-xs font-medium">{table.notes[day]}</span>
                        </td>
                      ))}
                    </tr>
                    <tr className="bg-slate-50 border-b">
                      <th className="p-3 sticky left-0 bg-slate-50 z-20 border-r font-bold text-gray-500">曜日</th>
                      {daysInMonth.map(day => {
                        const dow = getDayOfWeek(day);
                        const color = dow === '日' ? 'text-red-500' : dow === '土' ? 'text-blue-500' : 'text-gray-400';
                        return <th key={day} className={`date-header p-2 text-xs font-black ${color} border-r`}>{dow}</th>;
                      })}
                    </tr>
                    <tr className="bg-blue-50 text-blue-900 font-bold border-b">
                      <DiagonalHeader topLeft={table.name} bottomRight="日付" />
                      {daysInMonth.map(day => (
                        <th key={day} className="date-header p-2 min-w-[50px] text-center border-r">{day}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.staffList.map(staff => (
                      <tr key={staff.id} className="hover:bg-blue-50 group transition-all">
                        <td className="name-col p-4 font-bold sticky left-0 bg-white z-10 border-r border-b flex justify-between items-center shadow-[4px_0_8px_-4px_rgba(0,0,0,0.1)]">
                          <span>{staff.name}</span>
                          <button onClick={() => deleteExtraStaff(table.id, staff.id)} className="text-red-300 opacity-0 group-hover:opacity-100 hover:text-red-600 text-[10px] transition-all print:hidden">削除</button>
                        </td>
                        {daysInMonth.map((_, sidx) => (
                          <td key={sidx} className="shift-cell p-1.5 text-center border-r border-b hover:bg-white cursor-pointer" onClick={() => toggleExtraShift(table.id, staff.id, sidx)}>
                            <div className={`w-10 h-10 flex items-center justify-center rounded-lg font-black mx-auto text-xs ${getShiftColor(staff.shifts[sidx])}`}>{staff.shifts[sidx]}</div>
                          </td>
                        ))}
                      </tr>
                    ))}
                    <tr className="cursor-pointer group print:hidden" onClick={() => addExtraStaff(table.id)}>
                      <td className="p-4 bg-white sticky left-0 z-10 border-r border-b text-center">
                        <div className="w-10 h-10 flex items-center justify-center rounded-full bg-blue-600 text-white mx-auto shadow-lg group-hover:scale-110 transition-transform font-bold text-2xl">+</div>
                      </td>
                      <td colSpan={daysInMonth.length} className="bg-gray-50 border-b group-hover:bg-gray-100 transition-colors"></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
