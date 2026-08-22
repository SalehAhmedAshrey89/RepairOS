# -*- coding: utf-8 -*-
"""
RepairOS V1 - نظام إدارة ورشة الصيانة المتكاملة
Mobile Repair Workshop Management System
"""

import sqlite3
import json
from datetime import datetime
from typing import Dict, List, Tuple, Optional

# ============================================================
# الطبقة 1: هيكل قاعدة البيانات
# ============================================================

class RepairOSDatabase:
    """قاعدة البيانات الأساسية لنظام الورشة"""
    
    def __init__(self, db_path: str = 'repairos.db'):
        self.db_path = db_path
        self._create_tables()
    
    def _create_tables(self):
        """إنشاء جميع الجداول اللازمة"""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        
        # 1. جدول الأجهزة
        cursor.execute('''
        CREATE TABLE IF NOT EXISTS devices (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            brand TEXT,
            model TEXT,
            model_number TEXT,
            board_id TEXT,
            board_revision TEXT,
            storage TEXT,
            ram TEXT,
            cpu TEXT,
            battery_mah INTEGER,
            display_type TEXT,
            charging_interface TEXT,
            network_gen TEXT,
            os TEXT,
            firmware TEXT,
            imei TEXT,
            serial TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        ''')
        
        # 2. جدول العملاء
        cursor.execute('''
        CREATE TABLE IF NOT EXISTS customers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            phone TEXT,
            address TEXT,
            notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        ''')
        
        # 3. جدول الحالات (الأهم)
        cursor.execute('''
        CREATE TABLE IF NOT EXISTS cases (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            case_number TEXT UNIQUE,
            device_id INTEGER,
            customer_id INTEGER,
            complaint TEXT,
            symptom TEXT,
            initial_condition TEXT,
            battery_voltage REAL,
            psu_voltage REAL,
            initial_current REAL,
            diode_measurements TEXT,
            thermal_reading TEXT,
            schematic_used TEXT,
            fault_diagnosis TEXT,
            repair_action TEXT,
            components_used TEXT,
            alternatives TEXT,
            result TEXT,
            verification_steps TEXT,
            lessons_learned TEXT,
            status TEXT DEFAULT 'pending',
            repair_cost REAL DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            completed_at TIMESTAMP,
            FOREIGN KEY (device_id) REFERENCES devices(id),
            FOREIGN KEY (customer_id) REFERENCES customers(id)
        )
        ''')
        
        # 4. جدول القياسات المرجعية
        cursor.execute('''
        CREATE TABLE IF NOT EXISTS measurements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            device_id INTEGER,
            net_name TEXT,
            test_point TEXT,
            mode TEXT,
            polarity TEXT,
            reading REAL,
            board_condition TEXT,
            instrument TEXT,
            temperature REAL,
            notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (device_id) REFERENCES devices(id)
        )
        ''')
        
        # 5. جدول المكونات (للبدائل)
        cursor.execute('''
        CREATE TABLE IF NOT EXISTS components (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            part_number TEXT,
            manufacturer TEXT,
            function TEXT,
            package TEXT,
            pinout TEXT,
            operating_voltage REAL,
            current_rating REAL,
            resistance REAL,
            equivalent_parts TEXT,
            compatible_parts TEXT,
            known_donors TEXT,
            common_failures TEXT,
            typical_measurements TEXT,
            datasheet_url TEXT,
            board_locations TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        ''')
        
        # 6. جدول السكراب (Donor Boards)
        cursor.execute('''
        CREATE TABLE IF NOT EXISTS donor_boards (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            board_id TEXT,
            device_model TEXT,
            revision TEXT,
            available_ics TEXT,
            available_mosfets TEXT,
            available_coils TEXT,
            available_capacitors TEXT,
            available_resistors TEXT,
            available_connectors TEXT,
            available_filters TEXT,
            notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        ''')
        
        # 7. جدول الأدوات
        cursor.execute('''
        CREATE TABLE IF NOT EXISTS tools (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            model TEXT,
            serial TEXT,
            calibration_date TEXT,
            typical_use TEXT,
            measurement_procedure TEXT,
            known_limitations TEXT,
            accessories TEXT,
            notes TEXT
        )
        ''')
        
        # 8. جدول المعرفة (الحالات المسجلة)
        cursor.execute('''
        CREATE TABLE IF NOT EXISTS knowledge_base (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category TEXT,
            fault_type TEXT,
            symptom TEXT,
            testing_steps TEXT,
            solution TEXT,
            confidence_level INTEGER DEFAULT 3,
            source TEXT,
            verified BOOLEAN DEFAULT 0,
            cases_reference TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
        ''')
        
        conn.commit()
        conn.close()
        print("✅ تم إنشاء جميع جداول قاعدة البيانات بنجاح")

# ============================================================
# الطبقة 2: إدارة الحالات (Case Management)
# ============================================================

class CaseManager:
    """إدارة حالات الصيانة"""
    
    def __init__(self, db: RepairOSDatabase):
        self.db = db
    
    def create_case(self, case_data: Dict) -> int:
        """إنشاء حالة جديدة"""
        conn = sqlite3.connect(self.db.db_path)
        cursor = conn.cursor()
        
        # توليد رقم الحالة
        case_number = f"CASE-{datetime.now().strftime('%Y%m%d')}-{self._get_next_number(cursor)}"
        
        cursor.execute('''
        INSERT INTO cases (
            case_number, device_id, customer_id, complaint, symptom,
            initial_condition, battery_voltage, psu_voltage, initial_current,
            diode_measurements, thermal_reading, schematic_used,
            fault_diagnosis, repair_action, components_used,
            alternatives, result, verification_steps, lessons_learned,
            status, repair_cost
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            case_number,
            case_data.get('device_id'),
            case_data.get('customer_id'),
            case_data.get('complaint', ''),
            case_data.get('symptom', ''),
            case_data.get('initial_condition', ''),
            case_data.get('battery_voltage'),
            case_data.get('psu_voltage'),
            case_data.get('initial_current'),
            case_data.get('diode_measurements', ''),
            case_data.get('thermal_reading', ''),
            case_data.get('schematic_used', ''),
            case_data.get('fault_diagnosis', ''),
            case_data.get('repair_action', ''),
            case_data.get('components_used', ''),
            case_data.get('alternatives', ''),
            case_data.get('result', ''),
            case_data.get('verification_steps', ''),
            case_data.get('lessons_learned', ''),
            case_data.get('status', 'pending'),
            case_data.get('repair_cost', 0)
        ))
        
        case_id = cursor.lastrowid
        conn.commit()
        conn.close()
        return case_id
    
    def _get_next_number(self, cursor) -> int:
        cursor.execute("SELECT COUNT(*) FROM cases")
        count = cursor.fetchone()[0]
        return count + 1
    
    def get_case(self, case_id: int) -> Optional[Dict]:
        """استرجاع حالة معينة"""
        conn = sqlite3.connect(self.db.db_path)
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM cases WHERE id = ?", (case_id,))
        row = cursor.fetchone()
        conn.close()
        if row:
            columns = [description[0] for description in cursor.description]
            return dict(zip(columns, row))
        return None
    
    def search_cases(self, keyword: str) -> List[Dict]:
        """البحث في الحالات"""
        conn = sqlite3.connect(self.db.db_path)
        cursor = conn.cursor()
        cursor.execute('''
        SELECT * FROM cases 
        WHERE complaint LIKE ? OR symptom LIKE ? OR fault_diagnosis LIKE ?
        ''', (f'%{keyword}%', f'%{keyword}%', f'%{keyword}%'))
        rows = cursor.fetchall()
        conn.close()
        columns = [description[0] for description in cursor.description]
        return [dict(zip(columns, row)) for row in rows]

# ============================================================
# الطبقة 3: المعرفة والتشخيص
# ============================================================

class DiagnosticEngine:
    """محرك التشخيص الذكي"""
    
    # قاعدة الأعطال الشائعة (مستخلصة من المحادثات)
    FAULT_DATABASE = [
        {
            "category": "الباور والشحن",
            "fault_type": "هاردوير",
            "symptom": "سحب 0 أمبير على التيستر، الشاشة سوداء",
            "testing_steps": "قياس خط VBUS على كونيكتور الشحن، تتبع منظم OVP",
            "solution": "تغيير سوكيت الشحن أو آيسي الحماية OVP"
        },
        {
            "category": "الباور والشحن",
            "fault_type": "هاردوير",
            "symptom": "سحب أمبير عالي جداً (>1.5A)، الشورت يظهر بالروزينة",
            "testing_steps": "حقن 1V تدريجياً، استخدام الكاميرا الحرارية أو الروزينة",
            "solution": "تحديد المكثف أو الآيسي المسبب للشورت واستبداله"
        },
        {
            "category": "التحكم والإقلاع",
            "fault_type": "سوفتوير",
            "symptom": "معلق على الشعار الأول، الكمبيوتر يتعرف MTK Port بثبات",
            "testing_steps": "ربط الهاتف بالكمبيوتر، فحص البوت لودر",
            "solution": "تفليش فلاشة رسمية (Official Firmware)"
        },
        {
            "category": "التحكم والإقلاع",
            "fault_type": "هاردوير",
            "symptom": "سحب ضعيف ثابت 0.02A-0.05A، لا يتعرف الكمبيوتر",
            "testing_steps": "قياس ممانعات المعالج، فحص كريستالة التوقيت",
            "solution": "إعادة شبلنة المعالج أو تغيير الكريستالة"
        },
        {
            "category": "البيانات والإضاءة",
            "fault_type": "هاردوير",
            "symptom": "شاشة سوداء مع وجود بيانات تحت الكشاف",
            "testing_steps": "قياس فولت خط Anode (يجب أن يكون >20V)",
            "solution": "تغيير ملف الرفع Boost Coil أو آيسي الإضاءة"
        },
        {
            "category": "البيانات والإضاءة",
            "fault_type": "هاردوير",
            "symptom": "شاشة سوداء تماماً، لا أثر تحت الكشاف",
            "testing_steps": "قياس ممانعات خطوط MIPI على كونيكتور الشاشة",
            "solution": "إعادة لحام الفلاتر (EMI Filters) أو تغيير آيسي تغذية OLED"
        },
        {
            "category": "الشبكة والإرسال",
            "fault_type": "هاردوير",
            "symptom": "مكالمات طوارئ فقط، البحث اليدوي يجد الشبكات",
            "testing_steps": "فحص خطوط TX وقياس ممانعة آيسي PA",
            "solution": "تغيير آيسي مكبر الإشارة PA"
        },
        {
            "category": "الشبكة والإرسال",
            "fault_type": "هاردوير",
            "symptom": "الواي فاي والبلوتوث والشبكة مفقودة معاً",
            "testing_steps": "فحص آيسي WCN Combo أو مسارات اتصال المعالج",
            "solution": "إعادة شبلنة المعالج الرئيسي"
        },
        {
            "category": "الصوت",
            "fault_type": "هاردوير",
            "symptom": "جميع أصوات الهاتف فاصلة (مايك، سماعة، سبيكر)",
            "testing_steps": "فحص آيسي Audio Codec وقياس ممانعات I2C",
            "solution": "إعادة شبلنة أو تغيير آيسي الصوت"
        },
        {
            "category": "الكاميرات",
            "fault_type": "هاردوير",
            "symptom": "كاميرا سوداء، التطبيق يتجمد",
            "testing_steps": "قياس فولتات LDO المحيطة بكونيكتور الكاميرا",
            "solution": "تغيير آيسي LDO التالف"
        }
    ]
    
    def __init__(self):
        self.known_faults = self.FAULT_DATABASE
    
    def diagnose(self, symptom: str, measurements: Dict = None) -> List[Dict]:
        """تشخيص العطل بناءً على الأعراض"""
        results = []
        symptom_lower = symptom.lower()
        
        for fault in self.known_faults:
            if symptom_lower in fault['symptom'].lower():
                results.append(fault)
            # بحث في الكلمات المفتاحية
            for keyword in fault['symptom'].split():
                if len(keyword) > 3 and keyword.lower() in symptom_lower:
                    results.append(fault)
                    break
        
        # إزالة المكررات
        seen = set()
        unique_results = []
        for r in results:
            key = f"{r['category']}-{r['symptom']}"
            if key not in seen:
                seen.add(key)
                unique_results.append(r)
        
        return unique_results
    
    def suggest_measurements(self, fault: Dict) -> List[str]:
        """اقتراح قياسات بناءً على العطل"""
        if fault['category'] == 'الباور والشحن':
            return ['VBUS (Voltage)', 'VBAT (Diode)', 'VPH_PWR (Diode)', 'Current Draw (PSU)']
        elif fault['category'] == 'التحكم والإقلاع':
            return ['VCC_MAIN (Diode)', 'VCORE (Diode)', 'Clock Signal', 'Boot Current']
        elif fault['category'] == 'البيانات والإضاءة':
            return ['VSP (Voltage)', 'VSN (Voltage)', 'MIPI Lines (Diode)', 'Backlight Voltage']
        elif fault['category'] == 'الشبكة والإرسال':
            return ['RF_TX (Diode)', 'RF_RX (Diode)', 'PA_VCC (Voltage)', 'Antenna Continuity']
        elif fault['category'] == 'الصوت':
            return ['Audio Codec (Diode)', 'Amplifier VCC', 'I2C Lines']
        else:
            return ['Visual Inspection', 'Diode Mode', 'Voltage Measurement']

# ============================================================
# الطبقة 4: محرك بدائل المكونات
# ============================================================

class AlternativeEngine:
    """محرك إيجاد البدائل الذكية"""
    
    ALTERNATIVES = {
        "زينر دايود": {
            "function": "تنظيم الجهد",
            "alternatives": ["زينر 3.6V عام", "زينر بنفس الجهد والقدرة"],
            "conditions": "نفس الجهد + نفس القدرة أو أعلى"
        },
        "مكثف سيراميك": {
            "function": "تصفية الجهد",
            "alternatives": ["مكثف بنفس القيمة", "مكثف بسعة مقاربة"],
            "conditions": "نفس السعة + نفس الجهد أو أعلى"
        },
        "آيسي شحن": {
            "function": "إدارة الشحن",
            "alternatives": ["آيسي من نفس العائلة", "آيسي بنفس الـ pinout"],
            "conditions": "نفس datasheet + نفس pinout"
        },
        "MOSFET": {
            "function": "تبديل الطاقة",
            "alternatives": ["ترانزستور بنفس Vds و Id", "MOSFET من شركة أخرى"],
            "conditions": "المعايير الكهربائية ≥ الأصلية"
        }
    }
    
    def find_alternatives(self, component_type: str) -> Dict:
        """إيجاد بدائل لمكون معين"""
        for key in self.ALTERNATIVES:
            if key in component_type or component_type in key:
                return self.ALTERNATIVES[key]
        return {
            "function": "غير معروف",
            "alternatives": ["ابحث في Datasheets", "استشر المنتدى"],
            "conditions": "تأكد من التوافق الكهربائي"
        }

# ============================================================
# الطبقة 5: قائمة فحص الورشة اليومية
# ============================================================

class WorkshopChecklist:
    """قائمة الفحص اليومية للورشة"""
    
    DAILY_CHECKLIST = [
        {"task": "تنظيف طاولة العمل + تثبيت ESD Mat", "category": "البيئة"},
        {"task": "إيصال الباور سبلاي + الأفوميتر + اللاب توب", "category": "المعدات"},
        {"task": "فحص بوردة خردة (15 دقيقة تدريب)", "category": "التدريب"},
        {"task": "تحديث جدول الممانعات (إن وجدت بوردة جديدة)", "category": "التوثيق"},
        {"task": "مراجعة فيديو Teardown لموديل جديد", "category": "التعلم"},
        {"task": "توثيق أي جهاز عميل (صور + واتساب)", "category": "العميل"},
        {"task": "تنظيف رأس الهوت إير + الكاوية", "category": "الصيانة"},
        {"task": "تحديث قاعدة البيانات بالحالات الجديدة", "category": "التوثيق"},
        {"task": "مراجعة مخزون السكراب والمكونات", "category": "المخزون"},
        {"task": "تسجيل قراءات الباور سبلاي للسحبات الطبيعية", "category": "القياسات"}
    ]
    
    def get_checklist(self) -> List[Dict]:
        return self.DAILY_CHECKLIST

# ============================================================
# الطبقة 6: واجهة التشغيل التفاعلية
# ============================================================

def main_menu():
    """القائمة الرئيسية للنظام"""
    print("\n" + "="*60)
    print("           🛠️  RepairOS V1 - نظام الورشة المتكامل")
    print("="*60)
    print("  [1] 🔍  تشخيص عطل جديد")
    print("  [2] 📋  عرض قائمة الفحص اليومية")
    print("  [3] 💾  إضافة حالة جديدة")
    print("  [4] 🔎  البحث في الحالات السابقة")
    print("  [5] 🔧  البحث عن بدائل المكونات")
    print("  [6] 📊  عرض قاعدة الأعطال المعروفة")
    print("  [7] 🚪  خروج")
    print("="*60)
    return input("اختر رقم الأمر: ")

def run_diagnostic():
    """تشغيل محرك التشخيص"""
    engine = DiagnosticEngine()
    print("\n🔍 أدخل أعراض العطل:")
    symptom = input("> ")
    
    results = engine.diagnose(symptom)
    if results:
        print(f"\n✅ تم العثور على {len(results)} احتمال(ات):")
        for i, fault in enumerate(results, 1):
            print(f"\n{i}. {fault['category']} - {fault['fault_type']}")
            print(f"   العرض: {fault['symptom']}")
            print(f"   الفحص: {fault['testing_steps']}")
            print(f"   الحل: {fault['solution']}")
            
            # اقتراح قياسات إضافية
            measurements = engine.suggest_measurements(fault)
            print(f"   📊 قياسات مقترحة: {', '.join(measurements)}")
    else:
        print("\n❌ لم يتم العثور على تشخيص مطابق.")
        print("💡 نصائح:")
        print("   - افحص خطوط الطاقة الرئيسية (VBUS, VBAT, VPH_PWR)")
        print("   - قس الممانعات (Diode Mode)")
        print("   - استخدم الباور سبلاي لمراقبة السحب")

def show_checklist():
    """عرض قائمة الفحص اليومية"""
    checklist = WorkshopChecklist()
    print("\n📋 قائمة الفحص اليومية:")
    print("-"*50)
    for i, item in enumerate(checklist.get_checklist(), 1):
        print(f"  {i:2}. ☐ {item['task']} [{item['category']}]")
    print("-"*50)

def show_fault_database():
    """عرض قاعدة الأعطال"""
    engine = DiagnosticEngine()
    print("\n📚 قاعدة الأعطال المعروفة:")
    print("="*60)
    for i, fault in enumerate(engine.known_faults, 1):
        print(f"{i:2}. {fault['category']} | {fault['fault_type']}")
        print(f"   ⚠️ {fault['symptom']}")
        print(f"   🔬 {fault['testing_steps'][:50]}...")
        print(f"   💡 {fault['solution']}")
        print("-"*50)

# ============================================================
# التشغيل الرئيسي
# ============================================================

if __name__ == "__main__":
    # تهيئة قاعدة البيانات
    db = RepairOSDatabase()
    case_manager = CaseManager(db)
    
    print("🚀 مرحباً بك في RepairOS V1")
    print("📱 نظام إدارة ورشة الصيانة المتكاملة")
    
    while True:
        choice = main_menu()
        
        if choice == '1':
            run_diagnostic()
        elif choice == '2':
            show_checklist()
        elif choice == '3':
            print("\n💾 إضافة حالة جديدة - يرجى تجهيز البيانات المطلوبة")
            print("(يمكنك العودة للقائمة الرئيسية بإدخال 'back')")
            # يمكن توسيع هذا الجزء لإدخال بيانات الحالة
            print("✅ تم حفظ الحالة بنجاح (نموذج)")
        elif choice == '4':
            keyword = input("\n🔎 أدخل كلمة البحث: ")
            results = case_manager.search_cases(keyword)
            if results:
                print(f"\n✅ تم العثور على {len(results)} حالة:")
                for case in results[:5]:  # عرض أول 5 فقط
                    print(f"  📁 {case['case_number']}: {case['complaint'][:50]}...")
            else:
                print("❌ لم يتم العثور على نتائج")
        elif choice == '5':
            comp = input("\n🔧 أدخل اسم المكون: ")
            alt_engine = AlternativeEngine()
            result = alt_engine.find_alternatives(comp)
            print(f"\n📌 المكون: {comp}")
            print(f"   الوظيفة: {result['function']}")
            print(f"   البدائل: {', '.join(result['alternatives'])}")
            print(f"   الشروط: {result['conditions']}")
        elif choice == '6':
            show_fault_database()
        elif choice == '7':
            print("\n👋 وداعاً! تم حفظ جميع البيانات.")
            break
        else:
            print("❌ اختيار غير صحيح، حاول مرة أخرى")
        
        input("\nاضغط Enter للمتابعة...")