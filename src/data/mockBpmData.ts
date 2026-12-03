import { 
  ProcessDefinition, 
  ProcessInstance, 
  TaskItem, 
  TaskHeatmapData, 
  EndpointConfig, 
  RBACItem, 
  UserAccount,
  AllocationRule,
  ProcessRBACDefinition,
  RBACAuditLogEntry
} from '../types/bpm';

export const INITIAL_PROCESS_DEFINITIONS: ProcessDefinition[] = [
  {
    id: 'proc_sdd',
    key: 'SDD',
    name: 'GIẢI NGÂN (SDD)',
    version: 2,
    status: 'checkin',
    engine: 'Camunda',
    creator: 'daohanh.forwork@gmail.com',
    checkinUser: 'tambv',
    createdAt: '07/07/2025 20:43:27',
    description: 'Quy trình giải ngân vốn vay doanh nghiệp SME và chuỗi cung ứng',
    category: 'Banking',
    nodes: [
      { id: 'start_sdd', name: 'KHOI TAO HO SO', type: 'startEvent', x: 80, y: 390, width: 36, height: 36 },
      { id: 'task_cbbh', name: 'CAN BO BAN HANG', type: 'userTask', x: 190, y: 190, width: 90, height: 48, assigneeRole: 'NCLOS SALE', slaHours: 4 },
      { id: 'task_hoanthien', name: 'CHO HOAN THIEN', type: 'userTask', x: 190, y: 300, width: 90, height: 48, assigneeRole: 'NCLOS SALE', slaHours: 8 },
      { id: 'task_choxuly', name: 'CHO XU LY', type: 'userTask', x: 310, y: 190, width: 90, height: 48, assigneeRole: 'NCLOS B CO', slaHours: 6 },
      { id: 'task_tiepnhan', name: 'TIEP NHAN HO SO', type: 'userTask', x: 260, y: 460, width: 100, height: 50, assigneeRole: 'NCLOS B TLCO', slaHours: 2 },
      { id: 'task_msca', name: 'MSCA XU LY', type: 'serviceTask', x: 200, y: 590, width: 90, height: 45 },
      { id: 'task_cbbh_nhap', name: 'CBBH NHAP THONG TIN', type: 'userTask', x: 200, y: 690, width: 95, height: 45, assigneeRole: 'NCLOS SALE', slaHours: 4 },
      { id: 'task_gdtt', name: 'GDTT', type: 'userTask', x: 420, y: 250, width: 80, height: 45, assigneeRole: 'NCLOS CA', slaHours: 12 },
      { id: 'task_taotailieu', name: 'CHO TAO TAI LIEU HSGN', type: 'userTask', x: 340, y: 590, width: 95, height: 45, assigneeRole: 'NCLOS B TK', slaHours: 4 },
      { id: 'task_kiemtra_dk', name: 'KIEM TRA DIEU KIEN GIAI NGAN', type: 'userTask', x: 340, y: 645, width: 95, height: 48, assigneeRole: 'NCLOS B KS2', slaHours: 6 },
      { id: 'task_cso_kiemsoat', name: 'CSO KIEM SOAT HO SO', type: 'userTask', x: 340, y: 775, width: 95, height: 45, assigneeRole: 'NCLOS B KS2', slaHours: 4 },
      { id: 'task_lodv', name: 'LODV DUYET HO SO', type: 'userTask', x: 200, y: 890, width: 95, height: 45, assigneeRole: 'NCLOS ADMIN', slaHours: 8 },
      { id: 'task_validation', name: 'CHO VALIDATION', type: 'serviceTask', x: 400, y: 840, width: 90, height: 45 },
      { id: 'task_ksv_cso', name: 'KSV CSO PHE DUYET', type: 'userTask', x: 490, y: 775, width: 95, height: 45, assigneeRole: 'NCLOS CA', slaHours: 12 },
      { id: 'task_bosung', name: 'CHO BO SUNG HO SO TU FRONT END', type: 'userTask', x: 480, y: 490, width: 95, height: 45, assigneeRole: 'NCLOS SALE', slaHours: 24 },
      { id: 'task_cso_kyloi', name: 'CSO XU LY HO SO SI KY LOI', type: 'userTask', x: 530, y: 490, width: 95, height: 45, assigneeRole: 'NCLOS B KS2', slaHours: 8 },
      { id: 'task_chogiaingan', name: 'CHO GIAI NGAN', type: 'userTask', x: 600, y: 610, width: 90, height: 45, assigneeRole: 'NCLOS ADMIN', slaHours: 6 },
      { id: 'task_tichhop', name: 'TICH HOP', type: 'serviceTask', x: 670, y: 550, width: 80, height: 45 },
      { id: 'task_ksv_ketqua', name: 'KSV XEM XET KET QUA TICH HOP', type: 'userTask', x: 670, y: 675, width: 95, height: 45, assigneeRole: 'NCLOS CA', slaHours: 4 },
      { id: 'gw_1', name: 'X', type: 'exclusiveGateway', x: 170, y: 395, width: 36, height: 36 },
      { id: 'gw_2', name: 'X', type: 'exclusiveGateway', x: 270, y: 565, width: 36, height: 36 },
      { id: 'gw_3', name: 'X', type: 'exclusiveGateway', x: 370, y: 710, width: 36, height: 36 },
      { id: 'gw_4', name: 'X', type: 'exclusiveGateway', x: 600, y: 520, width: 36, height: 36 },
      { id: 'end_tuchoi', name: 'TU CHOI', type: 'endEvent', x: 170, y: 830, width: 32, height: 32 },
      { id: 'end_hoanthanh', name: 'HOAN THANH', type: 'endEvent', x: 740, y: 510, width: 32, height: 32 },
    ],
    edges: [
      { id: 'e1', source: 'start_sdd', target: 'gw_1', label: 'Khoi tao' },
      { id: 'e2', source: 'gw_1', target: 'task_cbbh', label: 'Online' },
      { id: 'e3', source: 'gw_1', target: 'task_tiepnhan', label: 'Offline' },
      { id: 'e4', source: 'task_cbbh', target: 'task_choxuly', label: 'Online Submit' },
      { id: 'e5', source: 'task_cbbh', target: 'task_hoanthien', label: 'Sale Reject' },
      { id: 'e6', source: 'task_choxuly', target: 'task_gdtt', label: 'Submit GDTT' },
      { id: 'e7', source: 'task_tiepnhan', target: 'gw_2', label: 'Phân luồng' },
      { id: 'e8', source: 'gw_2', target: 'task_msca', label: 'Auto loan' },
      { id: 'e9', source: 'gw_2', target: 'task_taotailieu', label: 'New workitem' },
      { id: 'e10', source: 'task_taotailieu', target: 'task_kiemtra_dk', label: 'Kiem tra' },
      { id: 'e11', source: 'task_kiemtra_dk', target: 'gw_3', label: 'Xet duyet' },
      { id: 'e12', source: 'gw_3', target: 'task_cso_kiemsoat', label: 'CSO Kiem soat' },
      { id: 'e13', source: 'task_cso_kiemsoat', target: 'task_validation', label: 'Submit' },
      { id: 'e14', source: 'task_validation', target: 'task_ksv_cso', label: 'Pass' },
      { id: 'e15', source: 'task_ksv_cso', target: 'task_chogiaingan', label: 'CSO Approve' },
      { id: 'e16', source: 'task_chogiaingan', target: 'gw_4', label: 'Chuyen tien' },
      { id: 'e17', source: 'gw_4', target: 'task_tichhop', label: 'Sync' },
      { id: 'e18', source: 'task_tichhop', target: 'end_hoanthanh', label: 'Hoan thanh' },
      { id: 'e19', source: 'gw_3', target: 'end_tuchoi', label: 'Reject' },
    ],
    xml: `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
  xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
  xmlns:camunda="http://camunda.org/schema/1.0/bpmn"
  id="Definitions_SDD" targetNamespace="http://bpmn.io/schema/bpmn">
  <bpmn:process id="SDD" name="GIẢI NGÂN (SDD)" isExecutable="true" camunda:versionTag="v2.0">
    <bpmn:startEvent id="start_sdd" name="KHOI TAO HO SO" />
    <bpmn:userTask id="task_tiepnhan" name="TIEP NHAN HO SO" camunda:candidateGroups="NCLOS B TLCO" />
    <bpmn:userTask id="task_choxuly" name="CHO XU LY" camunda:candidateGroups="NCLOS B CO" />
    <bpmn:userTask id="task_chogiaingan" name="CHO GIAI NGAN" camunda:candidateGroups="NCLOS ADMIN" />
    <bpmn:endEvent id="end_hoanthanh" name="HOAN THANH" />
  </bpmn:process>
</bpmn:definitions>`
  },
  {
    id: 'proc_nclos',
    key: 'NCLOS',
    name: 'NCLOS – Thẩm định & Phê duyệt',
    version: 3,
    status: 'deployed',
    engine: 'Camunda',
    creator: 'daohanh.forwork@gmail.com',
    checkinUser: 'system_admin',
    createdAt: '17/05/2026 17:05:33',
    description: 'Quy trình thẩm định tín dụng, phê duyệt cấp hạn mức và thực địa',
    category: 'Banking',
    nodes: [
      { id: 'start_nclos', name: 'BAT DAU', type: 'startEvent', x: 60, y: 220, width: 36, height: 36 },
      { id: 'nclos_thamdinh1', name: 'THAM DINH 1', type: 'userTask', x: 140, y: 200, width: 110, height: 50, assigneeRole: 'NCLOS B CO', slaHours: 4 },
      { id: 'nclos_thamdinh2', name: 'THAM DINH 2', type: 'userTask', x: 330, y: 200, width: 110, height: 50, assigneeRole: 'NCLOS B CO', slaHours: 6 },
      { id: 'nclos_soan_kyso', name: 'SOAN HO SO KY SO', type: 'userTask', x: 520, y: 200, width: 110, height: 50, assigneeRole: 'NCLOS B TK', slaHours: 2 },
      { id: 'nclos_pheduyet_thucdia', name: 'PHE DUYET DE XUAT THUC DIA', type: 'userTask', x: 700, y: 200, width: 120, height: 50, assigneeRole: 'NCLOS FA', slaHours: 4 },
      { id: 'nclos_teamlead_phanbo', name: 'B TEAM LEAD PHAN BO', type: 'userTask', x: 140, y: 390, width: 115, height: 50, assigneeRole: 'NCLOS B TLCO', slaHours: 2 },
      { id: 'nclos_b_thamdinh1', name: 'B THAM DINH 1', type: 'userTask', x: 330, y: 390, width: 110, height: 50, assigneeRole: 'NCLOS B CO', slaHours: 4 },
      { id: 'nclos_b_thamdinh2', name: 'B THAM DINH 2', type: 'userTask', x: 520, y: 390, width: 110, height: 50, assigneeRole: 'NCLOS B CO', slaHours: 4 },
      { id: 'nclos_kiemsoat1', name: 'B KIEM SOAT CAP 1', type: 'userTask', x: 700, y: 390, width: 110, height: 50, assigneeRole: 'NCLOS ADMIN', slaHours: 4 },
      { id: 'nclos_thucdia', name: 'THUC DIA', type: 'userTask', x: 140, y: 550, width: 110, height: 50, assigneeRole: 'NCLOS FA', slaHours: 8 },
      { id: 'nclos_gw1', name: 'X', type: 'exclusiveGateway', x: 275, y: 208, width: 34, height: 34 },
      { id: 'nclos_gw2', name: 'X', type: 'exclusiveGateway', x: 465, y: 208, width: 34, height: 34 },
      { id: 'nclos_gw3', name: 'X', type: 'exclusiveGateway', x: 275, y: 398, width: 34, height: 34 },
      { id: 'nclos_gw4', name: 'X', type: 'exclusiveGateway', x: 465, y: 398, width: 34, height: 34 },
      { id: 'nclos_gw5', name: 'X', type: 'exclusiveGateway', x: 645, y: 398, width: 34, height: 34 },
      { id: 'nclos_gw6', name: 'X', type: 'exclusiveGateway', x: 275, y: 558, width: 34, height: 34 },
      { id: 'end_nclos', name: 'KET THUC', type: 'endEvent', x: 860, y: 398, width: 34, height: 34 },
    ],
    edges: [
      { id: 'ne1', source: 'start_nclos', target: 'nclos_thamdinh1' },
      { id: 'ne2', source: 'nclos_thamdinh1', target: 'nclos_gw1' },
      { id: 'ne3', source: 'nclos_gw1', target: 'nclos_thamdinh2', label: 'DEC THAM DINH 1' },
      { id: 'ne4', source: 'nclos_thamdinh2', target: 'nclos_gw2' },
      { id: 'ne5', source: 'nclos_gw2', target: 'nclos_soan_kyso' },
      { id: 'ne6', source: 'nclos_soan_kyso', target: 'nclos_pheduyet_thucdia' },
      { id: 'ne7', source: 'start_nclos', target: 'nclos_teamlead_phanbo' },
      { id: 'ne8', source: 'nclos_teamlead_phanbo', target: 'nclos_gw3' },
      { id: 'ne9', source: 'nclos_gw3', target: 'nclos_b_thamdinh1', label: 'DEC B TEAM LEAD' },
      { id: 'ne10', source: 'nclos_b_thamdinh1', target: 'nclos_gw4' },
      { id: 'ne11', source: 'nclos_gw4', target: 'nclos_b_thamdinh2' },
      { id: 'ne12', source: 'nclos_b_thamdinh2', target: 'nclos_gw5' },
      { id: 'ne13', source: 'nclos_gw5', target: 'nclos_kiemsoat1' },
      { id: 'ne14', source: 'nclos_gw3', target: 'nclos_thucdia' },
      { id: 'ne15', source: 'nclos_thucdia', target: 'nclos_gw6' },
      { id: 'ne16', source: 'nclos_kiemsoat1', target: 'end_nclos' },
    ]
  },
  {
    id: 'proc_pscf',
    key: 'PSCF',
    name: 'PSCF – Chuỗi ô tô sau giải ngân',
    version: 1,
    status: 'deployed',
    engine: 'Flowable',
    creator: 'daohanh.forwork@gmail.com',
    checkinUser: 'autouser',
    createdAt: '10/06/2026 09:15:00',
    description: 'Quy trình tài trợ chuỗi cung ứng đại lý ô tô và giải ngân định kỳ',
    category: 'Banking',
    nodes: [
      { id: 'pscf_s', name: 'KHOI TAO', type: 'startEvent', x: 60, y: 150, width: 36, height: 36 },
      { id: 'pscf_t1', name: 'TIEP NHAN DON VAY', type: 'userTask', x: 150, y: 140, width: 120, height: 50 },
      { id: 'pscf_t2', name: 'KIEM TRA KHO XE', type: 'userTask', x: 320, y: 140, width: 120, height: 50 },
      { id: 'pscf_t3', name: 'PHE DUYET HAN MUC', type: 'userTask', x: 490, y: 140, width: 120, height: 50 },
      { id: 'pscf_e', name: 'GIAI NGAN', type: 'endEvent', x: 660, y: 147, width: 36, height: 36 },
    ],
    edges: [
      { id: 'pe1', source: 'pscf_s', target: 'pscf_t1' },
      { id: 'pe2', source: 'pscf_t1', target: 'pscf_t2' },
      { id: 'pe3', source: 'pscf_t2', target: 'pscf_t3' },
      { id: 'pe4', source: 'pscf_t3', target: 'pscf_e' },
    ]
  },
  {
    id: 'proc_retailbio',
    key: 'RetailBio',
    name: 'RetailBio – Định danh sinh trắc học KHCN',
    version: 2,
    status: 'deployed',
    engine: 'Camunda',
    creator: 'daohanh.forwork@gmail.com',
    checkinUser: 'tambv',
    createdAt: '12/06/2026 14:00:20',
    description: 'Xác thực NFC CCCD gắn chip và sinh trắc học khuôn mặt tự động',
    category: 'Banking',
    nodes: [
      { id: 'rb_s', name: 'CHUP ANH CCCD', type: 'startEvent', x: 60, y: 150, width: 36, height: 36 },
      { id: 'rb_t1', name: 'QUET NFC CHIP', type: 'serviceTask', x: 160, y: 140, width: 120, height: 50 },
      { id: 'rb_t2', name: 'LIVENESS FACE MATCH', type: 'serviceTask', x: 330, y: 140, width: 120, height: 50 },
      { id: 'rb_t3', name: 'HAU KIEM BAN LE', type: 'userTask', x: 500, y: 140, width: 120, height: 50 },
      { id: 'rb_e', name: 'XAC THUC THANH CONG', type: 'endEvent', x: 670, y: 147, width: 36, height: 36 },
    ],
    edges: [
      { id: 'rbe1', source: 'rb_s', target: 'rb_t1' },
      { id: 'rbe2', source: 'rb_t1', target: 'rb_t2' },
      { id: 'rbe3', source: 'rb_t2', target: 'rb_t3' },
      { id: 'rbe4', source: 'rb_t3', target: 'rb_e' },
    ]
  }
];

export const INITIAL_INSTANCES: ProcessInstance[] = [
  {
    id: '6755399452413089',
    processKey: 'SDD',
    processName: 'GIẢI NGÂN (SDD)',
    recordCode: 'SDD-0000426693',
    currentStep: 'TIEP NHAN HO SO',
    name: 'CÔNG TY TNHH TM DỊCH VỤ AN BÌNH',
    status: 'ACTIVATED',
    startedAt: '19/05/2026 14:27:21',
    version: 2,
    createdBy: '15371639',
    activeNodeId: 'task_tiepnhan',
    amount: '4,500,000,000 VND',
    branch: 'Chi nhánh Hà Nội'
  },
  {
    id: '6755399452455708',
    processKey: 'SDD',
    processName: 'GIẢI NGÂN (SDD)',
    recordCode: '503558',
    currentStep: 'CAN BO BAN HANG',
    name: 'CÔNG TY TNHH XÂY DỰNG MINH PHÁT',
    status: 'ACTIVATED',
    startedAt: '19/05/2026 14:27:18',
    version: 2,
    createdBy: '15148358',
    activeNodeId: 'task_cbbh',
    amount: '1,200,000,000 VND',
    branch: 'Chi nhánh Sài Gòn'
  },
  {
    id: '2251799825074821',
    processKey: 'SDD',
    processName: 'GIẢI NGÂN (SDD)',
    recordCode: '503486',
    currentStep: 'GDTT',
    name: 'CÔNG TY TNHH QUỐC TẾ HẢI ĐĂNG',
    status: 'ACTIVATED',
    startedAt: '19/05/2026 14:27:16',
    version: 2,
    createdBy: '5910268',
    activeNodeId: 'task_gdtt',
    amount: '8,900,000,000 VND',
    branch: 'Chi nhánh Đà Nẵng'
  },
  {
    id: '2251799825038320',
    processKey: 'SDD',
    processName: 'GIẢI NGÂN (SDD)',
    recordCode: '503101',
    currentStep: 'CHO XU LY',
    name: 'CÔNG TY TNHH SAO MAI PHÁT TRIỂN',
    status: 'ACTIVATED',
    startedAt: '19/05/2026 14:27:14',
    version: 2,
    createdBy: '19169427',
    activeNodeId: 'task_choxuly',
    amount: '3,100,000,000 VND',
    branch: 'Chi nhánh Hải Phòng'
  },
  {
    id: '6755399452419839',
    processKey: 'SDD',
    processName: 'GIẢI NGÂN (SDD)',
    recordCode: 'SDD-0000426832',
    currentStep: 'KSV CSO PHE DUYET',
    name: 'CÔNG TY TNHH DỊCH VỤ VẬN TẢI THÀNH CÔNG',
    status: 'ACTIVATED',
    startedAt: '19/05/2026 14:27:12',
    version: 2,
    createdBy: '68183',
    activeNodeId: 'task_ksv_cso',
    amount: '6,700,000,000 VND',
    branch: 'Chi nhánh Cần Thơ'
  },
  {
    id: '6755399452409218',
    processKey: 'SDD',
    processName: 'GIẢI NGÂN (SDD)',
    recordCode: '503060',
    currentStep: 'CHO XU LY',
    name: 'CÔNG TY TNHH THƯƠNG MẠI TIẾN THỊNH',
    status: 'ACTIVATED',
    startedAt: '19/05/2026 14:27:09',
    version: 2,
    createdBy: '17277136',
    activeNodeId: 'task_choxuly',
    amount: '2,800,000,000 VND',
    branch: 'Chi nhánh Đồng Nai'
  },
  {
    id: '6755399452458970',
    processKey: 'SDD',
    processName: 'GIẢI NGÂN (SDD)',
    recordCode: '503585',
    currentStep: 'CHO HOAN THIEN',
    name: 'CÔNG TY CỔ PHẦN CÔNG NGHỆ Á CHÂU',
    status: 'ACTIVATED',
    startedAt: '19/05/2026 14:27:00',
    version: 2,
    createdBy: '13158856',
    activeNodeId: 'task_hoanthien',
    amount: '5,000,000,000 VND',
    branch: 'Chi nhánh Hà Nội'
  },
  {
    id: '6755399452417214',
    processKey: 'SDD',
    processName: 'GIẢI NGÂN (SDD)',
    recordCode: 'SDD-0000426883',
    currentStep: 'KSV CSO PHE DUYET',
    name: 'CÔNG TY TNHH KHÁNH HƯNG VIỆT',
    status: 'ACTIVATED',
    startedAt: '19/05/2026 14:26:57',
    version: 2,
    createdBy: '15675809',
    activeNodeId: 'task_ksv_cso',
    amount: '12,500,000,000 VND',
    branch: 'Chi nhánh TP.HCM'
  },
  // Additional instances with other statuses for realistic operations
  {
    id: '6755399452411122',
    processKey: 'SDD',
    processName: 'GIẢI NGÂN (SDD)',
    recordCode: 'SDD-0000426500',
    currentStep: 'CHO VALIDATION',
    name: 'CÔNG TY ĐẦU TƯ BẤT ĐỘNG SẢN HOÀNG GIA',
    status: 'ACTIVATED',
    startedAt: '19/05/2026 14:20:10',
    version: 2,
    createdBy: '9928172',
    activeNodeId: 'task_validation',
    amount: '15,000,000,000 VND',
    branch: 'Chi nhánh Hà Nội'
  },
  {
    id: '6755399452418899',
    processKey: 'SDD',
    processName: 'GIẢI NGÂN (SDD)',
    recordCode: 'SDD-0000426210',
    currentStep: 'HOAN THANH',
    name: 'CÔNG TY DƯỢC PHẨM TRUNG ƯƠNG 3',
    status: 'COMPLETED',
    startedAt: '18/05/2026 10:15:00',
    completedAt: '19/05/2026 11:30:00',
    version: 2,
    createdBy: '8821901',
    amount: '7,800,000,000 VND',
    branch: 'Chi nhánh Đà Nẵng'
  },
  {
    id: '6755399452419999',
    processKey: 'SDD',
    processName: 'GIẢI NGÂN (SDD)',
    recordCode: 'SDD-0000425999',
    currentStep: 'TU CHOI',
    name: 'CÔNG TY XNK NÔNG SẢN THỦ ĐÔ',
    status: 'CANCELED',
    startedAt: '18/05/2026 09:00:00',
    completedAt: '18/05/2026 16:45:00',
    version: 2,
    createdBy: '15371639',
    amount: '2,200,000,000 VND',
    branch: 'Chi nhánh Cần Thơ'
  }
];

export const TASKLIST_PRODUCT_CATALOG: Array<{
  code: string;
  name: string;
  description: string;
  applications: Array<{ code: string; name: string; processKey: string }>;
}> = [
  {
    code: 'NCLOS_GROUP',
    name: 'NCLOS GROUP',
    description: 'Nhóm sản phẩm cấp tín dụng & giải ngân doanh nghiệp SME',
    applications: [
      { code: 'SDD_DISBURSE', name: 'Giải ngân SME (SDD)', processKey: 'SDD' },
      { code: 'NCLOS_CREDIT', name: 'Cấp tín dụng NCLOS', processKey: 'NCLOS' },
      { code: 'PSCF_CHAIN', name: 'Tài trợ chuỗi (PSCF)', processKey: 'PSCF' },
    ],
  },
  {
    code: 'ADC',
    name: 'ADC',
    description: 'Auto Disbursement & Collateral Operations',
    applications: [
      { code: 'ADC_AUTO', name: 'ADC - Giải ngân tự động', processKey: 'ADC' },
      { code: 'ADC_CHECK', name: 'ADC - Kiểm soát chứng từ', processKey: 'ADC' },
    ],
  },
  {
    code: 'AFC',
    name: 'AFC',
    description: 'Asset Finance & Credit Control',
    applications: [
      { code: 'AFC_APPROVAL', name: 'AFC - Phê duyệt tài trợ tài sản', processKey: 'AFC' },
    ],
  },
  {
    code: 'BCLC',
    name: 'BCLC',
    description: 'Business Credit Line Corporate',
    applications: [
      { code: 'BCLC_LIMIT', name: 'BCLC - Cấp hạn mức tuần hoàn', processKey: 'BCLC' },
    ],
  },
  {
    code: 'BCLI',
    name: 'BCLI',
    description: 'Business Credit Line Individual',
    applications: [
      { code: 'BCLI_REVIEW', name: 'BCLI - Thẩm định tái cấp', processKey: 'BCLI' },
    ],
  },
  {
    code: 'BGTEE',
    name: 'BGTEE',
    description: 'Bank Guarantee Issuance & Amendment',
    applications: [
      { code: 'BGTEE_ISSUE', name: 'BGTEE - Phát hành bảo lãnh', processKey: 'BGTEE' },
      { code: 'BGTEE_AMEND', name: 'BGTEE - Tu chỉnh bảo lãnh', processKey: 'BGTEE' },
    ],
  },
  {
    code: 'BPDP',
    name: 'BPDP',
    description: 'Business Payment & Deposit Processing',
    applications: [
      { code: 'BPDP_CORE', name: 'BPDP - Xử lý thanh toán lô', processKey: 'BPDP' },
    ],
  },
  {
    code: 'C_PDM',
    name: 'C_PDM',
    description: 'Corporate Product Data Management',
    applications: [
      { code: 'CPDM_SYNC', name: 'C_PDM - Đồng bộ danh mục KHDN', processKey: 'C_PDM' },
    ],
  },
  {
    code: 'CLC',
    name: 'CLC',
    description: 'Commercial Letter of Credit',
    applications: [
      { code: 'CLC_OPEN', name: 'CLC - Mở L/C nhập khẩu', processKey: 'CLC' },
    ],
  },
  {
    code: 'CLI',
    name: 'CLI',
    description: 'Credit Limit Increase Workflow',
    applications: [
      { code: 'CLI_FAST', name: 'CLI - Tăng hạn mức nhanh', processKey: 'CLI' },
    ],
  },
  {
    code: 'CORPORATE',
    name: 'Corporate',
    description: 'Khách hàng Doanh nghiệp lớn (CIB)',
    applications: [
      { code: 'CORP_ONBOARD', name: 'Corporate - Onboarding CIB', processKey: 'CORP' },
      { code: 'CORP_LOAN', name: 'Corporate - Tín dụng hợp vốn', processKey: 'CORP' },
    ],
  },
  {
    code: 'DAO_PRODUCT',
    name: 'DAO_PRODUCT',
    description: 'Digital Account & Officer Assignment',
    applications: [
      { code: 'DAO_MAP', name: 'DAO - Phân giao mã cán bộ', processKey: 'DAO' },
    ],
  },
  {
    code: 'EGP',
    name: 'EGP',
    description: 'Electronic Guarantee Platform',
    applications: [
      { code: 'EGP_SIGN', name: 'EGP - Bảo lãnh điện tử', processKey: 'EGP' },
    ],
  },
  {
    code: 'ELD',
    name: 'ELD',
    description: 'Electronic Loan Disbursement',
    applications: [
      { code: 'ELD_FAST', name: 'ELD - Giải ngân trực tuyến', processKey: 'ELD' },
    ],
  },
  {
    code: 'EXCASH',
    name: 'Excash',
    description: 'Express Cash Management & Liquidity',
    applications: [
      { code: 'EXCASH_TX', name: 'Excash - Thu hộ / Chi hộ', processKey: 'EXCASH' },
    ],
  },
  {
    code: 'HDTG',
    name: 'Hợp đồng tiền gửi',
    description: 'Deposit Contract & Special Interest Rate',
    applications: [
      { code: 'HDTG_OPEN', name: 'Mở Hợp đồng tiền gửi KHDN', processKey: 'HDTG' },
      { code: 'HDTG_RATE', name: 'Phê duyệt lãi suất ưu đãi', processKey: 'HDTG' },
    ],
  },
  {
    code: 'INSURANCE_COMPLIANCE',
    name: 'Insurance Compliance',
    description: 'Kiểm soát tuân thủ bảo hiểm tài sản & khoản vay',
    applications: [
      { code: 'INS_VERIFY', name: 'Kiểm tra hợp đồng bảo hiểm', processKey: 'INS' },
    ],
  },
  {
    code: 'ISM',
    name: 'ISM',
    description: 'Internal Service & Incident Management',
    applications: [
      { code: 'ISM_REQ', name: 'ISM - Yêu cầu vận hành nội bộ', processKey: 'ISM' },
    ],
  },
  {
    code: 'LC',
    name: 'LC',
    description: 'Trade Finance Letter of Credit',
    applications: [
      { code: 'LC_IMPORT', name: 'LC - Thanh toán bộ chứng từ', processKey: 'LC' },
    ],
  },
  {
    code: 'P_PDM',
    name: 'P_PDM',
    description: 'Personal Product Data Management',
    applications: [
      { code: 'PPDM_CONF', name: 'P_PDM - Cấu hình sản phẩm bán lẻ', processKey: 'P_PDM' },
    ],
  },
];

export const INITIAL_TASKS: TaskItem[] = [
  {
    id: 'task_001',
    instanceId: '6755399452413089',
    recordCode: '12_11_2026_007_437',
    productCode: 'NCLOS_GROUP',
    productName: 'NCLOS GROUP',
    applicationCode: 'SDD_DISBURSE',
    applicationName: 'Giải ngân SME (SDD)',
    processKey: 'SDD',
    processName: 'GIẢI NGÂN (SDD)',
    taskName: 'Chờ KSV CN duyệt',
    customerCode: 'CIF884210',
    customerName: 'CÔNG TY TNHH TM DỊCH VỤ AN BÌNH',
    branchCode: 'VN0010437',
    branchName: 'VPBANK SONG CONG',
    createdBy: 'ext-cmc-thamnth',
    amount: '4,500,000,000 VND',
    assignee: 'tambv',
    candidateRoles: ['NCLOS B TLCO', 'NCLOS ADMIN'],
    priority: 'HIGH',
    slaHours: 2,
    startedAt: '12/11/2026 19:43:51',
    dueAt: '12/11/2026 21:43:51',
    status: 'ASSIGNED',
    history: [
      { id: 'h_1', timestamp: '12/11/2026 19:43:51', actor: 'ext-cmc-thamnth', stepName: 'Khởi tạo hồ sơ', action: 'SUBMIT', note: 'Tạo mới yêu cầu giải ngân đợt 1' },
      { id: 'h_2', timestamp: '12/11/2026 19:45:10', actor: 'System Auto-Router', stepName: 'Chờ KSV CN duyệt', action: 'ASSIGN', note: 'Phân bổ tự động tới tambv theo Workload Balancing' },
    ],
    formFields: [
      { id: 'f_tax', label: 'Mã số thuế', type: 'text', value: '0109887766', required: true },
      { id: 'f_amount', label: 'Số tiền giải ngân đề xuất', type: 'text', value: '4,500,000,000 VND', required: true },
      { id: 'f_term', label: 'Thời hạn vay (tháng)', type: 'number', value: 12, required: true },
      { id: 'f_interest', label: 'Lãi suất (%/năm)', type: 'number', value: 7.8, required: true },
      { id: 'f_purpose', label: 'Mục đích vay vốn', type: 'textarea', value: 'Bổ sung vốn lưu động thu mua nguyên vật liệu quý 3/2026', required: true },
      { id: 'f_collateral', label: 'Tài sản bảo đảm', type: 'select', value: 'Bất động sản công nghiệp', options: ['Bất động sản công nghiệp', 'Sổ tiết kiệm/Kỳ phiếu', 'Phương tiện vận tải', 'Quyền đòi nợ từ hợp đồng kinh tế'], required: true },
      { id: 'f_doc_verified', label: 'Đã kiểm tra tính đầy đủ của bộ hồ sơ pháp lý', type: 'checkbox', value: true }
    ]
  },
  {
    id: 'task_002',
    instanceId: '6755399452419839',
    recordCode: '04_11_2026_003_437',
    productCode: 'CORPORATE',
    productName: 'Corporate',
    applicationCode: 'CORP_LOAN',
    applicationName: 'Corporate - Tín dụng hợp vốn',
    processKey: 'CORP',
    processName: 'TÍN DỤNG HỢP VỐN CIB',
    taskName: 'KSV CSO PHE DUYET',
    customerCode: 'VND',
    customerName: 'ABBank',
    branchCode: 'VN0010437',
    branchName: 'VN0010437',
    createdBy: 'ext-cmc-thamnth',
    amount: '6,700,000,000 VND',
    assignee: 'tambv',
    candidateRoles: ['NCLOS CA'],
    priority: 'HIGH',
    slaHours: 12,
    startedAt: '04/11/2026 16:05:30',
    dueAt: '05/11/2026 04:05:30',
    status: 'ASSIGNED',
    history: [
      { id: 'h_3', timestamp: '04/11/2026 16:05:30', actor: 'ext-cmc-thamnth', stepName: 'Khởi tạo hồ sơ', action: 'SUBMIT', note: 'Đẩy hồ sơ từ cổng CIB' },
      { id: 'h_4', timestamp: '04/11/2026 16:12:04', actor: 'lannt', stepName: 'Thẩm định sơ bộ', action: 'APPROVE', note: 'Hồ sơ hợp lệ, chuyển KSV CSO phê duyệt' },
    ],
    formFields: [
      { id: 'f_compliance', label: 'Đánh giá rủi ro tín dụng', type: 'select', value: 'Hạng A - Rủi ro thấp', options: ['Hạng AAA - Tối ưu', 'Hạng A - Rủi ro thấp', 'Hạng BBB - Chấp nhận được', 'Hạng C - Rủi ro cao'] },
      { id: 'f_covenant', label: 'Điều kiện giải ngân tiên quyết', type: 'textarea', value: 'Đăng ký giao dịch bảo đảm thành công tại Cục ĐKGD BĐ Trung ương' },
      { id: 'f_approval_decision', label: 'Ý kiến phê duyệt cấp tín dụng', type: 'textarea', value: 'Đồng ý giải ngân đợt 1 với số tiền 6,700,000,000 VND theo đúng hạn mức phê duyệt.' }
    ]
  },
  {
    id: 'task_003',
    instanceId: '2251799825074821',
    recordCode: '04_11_2026_002_437',
    productCode: 'HDTG',
    productName: 'Hợp đồng tiền gửi',
    applicationCode: 'HDTG_OPEN',
    applicationName: 'Mở Hợp đồng tiền gửi KHDN',
    processKey: 'HDTG',
    processName: 'HỢP ĐỒNG TIỀN GỬI KHDN',
    taskName: 'Chờ KSV CN duyệt',
    customerCode: 'CIF503486',
    customerName: 'CÔNG TY TNHH QUỐC TẾ HẢI ĐĂNG',
    branchCode: 'VN0010437',
    branchName: 'VN0010437',
    createdBy: 'ext-cmc-thamnth',
    amount: '8,900,000,000 VND',
    assignee: 'tambv',
    candidateRoles: ['NCLOS CA'],
    priority: 'MEDIUM',
    slaHours: 12,
    startedAt: '04/11/2026 13:39:39',
    dueAt: '05/11/2026 01:39:39',
    status: 'ASSIGNED',
    history: [
      { id: 'h_5', timestamp: '04/11/2026 13:39:39', actor: 'ext-cmc-thamnth', stepName: 'Khởi tạo HĐTG', action: 'SUBMIT', note: 'Kỳ hạn 6 tháng, lãi suất ưu đãi 5.4%/năm' },
    ],
    formFields: [
      { id: 'f_director_note', label: 'Ghi chú Giám đốc trung tâm', type: 'textarea', value: 'Khách hàng có lịch sử tín dụng CIC sạch, doanh thu xuất khẩu tăng trưởng 25% cùng kỳ.' },
      { id: 'f_special_terms', label: 'Áp dụng gói ưu đãi lãi suất doanh nghiệp xuất khẩu', type: 'checkbox', value: true }
    ]
  },
  {
    id: 'task_004',
    instanceId: '6755399452409218',
    recordCode: 'SDD-0000426693',
    productCode: 'NCLOS_GROUP',
    productName: 'NCLOS GROUP',
    applicationCode: 'SDD_DISBURSE',
    applicationName: 'Giải ngân SME (SDD)',
    processKey: 'SDD',
    processName: 'GIẢI NGÂN (SDD)',
    taskName: 'TIEP NHAN HO SO',
    customerCode: 'CIF503060',
    customerName: 'CÔNG TY TNHH THỰC PHẨM SẠCH MIỀN BẮC',
    branchCode: 'VN0010001',
    branchName: 'CN HỘI SỞ CHÍNH',
    createdBy: 'tuandm',
    amount: '3,200,000,000 VND',
    assignee: null,
    candidateRoles: ['NCLOS B CO', 'NCLOS B TLCO'],
    priority: 'HIGH',
    slaHours: 4,
    startedAt: '19/05/2026 14:27:09',
    dueAt: '19/05/2026 18:27:09',
    status: 'UNASSIGNED',
    history: [
      { id: 'h_6', timestamp: '19/05/2026 14:27:09', actor: 'tuandm', stepName: 'TIEP NHAN HO SO', action: 'SUBMIT', note: 'Chờ tiếp nhận từ hàng đợi chung' },
    ],
    formFields: [
      { id: 'f_doc_archive', label: 'Mục đích lưu trữ & đối soát', type: 'text', value: 'Đối soát hồ sơ hạn mức thấu chi định kỳ' },
      { id: 'f_audit_pass', label: 'Đã hoàn tất lưu chiểu điện tử', type: 'checkbox', value: true }
    ]
  },
  {
    id: 'task_005',
    instanceId: '6755399452458970',
    recordCode: 'NCLOS-2026-503585',
    productCode: 'NCLOS_GROUP',
    productName: 'NCLOS GROUP',
    applicationCode: 'NCLOS_CREDIT',
    applicationName: 'Cấp tín dụng NCLOS',
    processKey: 'NCLOS',
    processName: 'NCLOS QUY TRÌNH TÍN DỤNG',
    taskName: 'B THAM DINH 1',
    customerCode: 'CIF503585',
    customerName: 'CÔNG TY CỔ PHẦN CÔNG NGHỆ XANH',
    branchCode: 'VN0010012',
    branchName: 'CN THĂNG LONG',
    createdBy: 'tuandm',
    amount: '12,500,000,000 VND',
    assignee: null,
    candidateRoles: ['NCLOS SALE', 'NCLOS B TLCO'],
    priority: 'MEDIUM',
    slaHours: 24,
    startedAt: '19/05/2026 14:27:00',
    dueAt: '20/05/2026 14:27:00',
    status: 'UNASSIGNED',
    history: [
      { id: 'h_7', timestamp: '19/05/2026 14:27:00', actor: 'tuandm', stepName: 'Khởi tạo hồ sơ SME', action: 'SUBMIT', note: 'Đề xuất cấp hạn mức mới 12.5 tỷ VND' },
    ],
    formFields: [
      { id: 'f_tech_eval', label: 'Thẩm định công nghệ tài sản bảo đảm', type: 'textarea', value: 'Dây chuyền sản xuất đạt tiêu chuẩn ISO 14001, giá trị định giá 15 tỷ VND' },
      { id: 'f_insure_verified', label: 'Bảo hiểm tài sản còn hiệu lực tối thiểu 12 tháng', type: 'checkbox', value: true }
    ]
  },
  {
    id: 'task_006',
    instanceId: '6755399452417214',
    recordCode: 'BGTEE-2026-00481',
    productCode: 'BGTEE',
    productName: 'BGTEE',
    applicationCode: 'BGTEE_ISSUE',
    applicationName: 'BGTEE - Phát hành bảo lãnh',
    processKey: 'BGTEE',
    processName: 'PHÁT HÀNH BẢO LÃNH NGÂN HÀNG',
    taskName: 'Kiểm soát pháp lý bảo lãnh',
    customerCode: 'CIF772104',
    customerName: 'TỔNG CÔNG TY XÂY DỰNG HẠ TẦNG ĐÔNG Á',
    branchCode: 'VN0010205',
    branchName: 'CN SÀI GÒN',
    createdBy: 'lannt',
    amount: '18,000,000,000 VND',
    assignee: 'tambv',
    candidateRoles: ['NCLOS B KS2'],
    priority: 'HIGH',
    slaHours: 6,
    startedAt: '18/05/2026 10:15:22',
    dueAt: '18/05/2026 16:15:22',
    status: 'ASSIGNED',
    history: [
      { id: 'h_8', timestamp: '18/05/2026 10:15:22', actor: 'lannt', stepName: 'Đề xuất phát hành thư bảo lãnh', action: 'SUBMIT', note: 'Bảo lãnh thực hiện hợp đồng gói thầu XL-04' },
    ],
    formFields: [
      { id: 'f_bg_type', label: 'Loại bảo lãnh', type: 'select', value: 'Bảo lãnh thực hiện hợp đồng', options: ['Bảo lãnh dự thầu', 'Bảo lãnh thực hiện hợp đồng', 'Bảo lãnh thanh toán', 'Bảo lãnh bảo hành'] },
      { id: 'f_final_check', label: 'Kiểm tra mẫu cam kết bảo lãnh', type: 'textarea', value: 'Mẫu thư bảo lãnh khớp chuẩn quy định Thông tư 11/2022/TT-NHNN' },
      { id: 'f_complete_ack', label: 'Xác nhận đủ điều kiện phát hành', type: 'checkbox', value: true }
    ]
  },
  {
    id: 'task_007',
    instanceId: '6755399452491102',
    recordCode: 'ADC-2026-00912',
    productCode: 'ADC',
    productName: 'ADC',
    applicationCode: 'ADC_AUTO',
    applicationName: 'ADC - Giải ngân tự động',
    processKey: 'ADC',
    processName: 'GIẢI NGÂN TỰ ĐỘNG (ADC)',
    taskName: 'Đối soát tài sản bảo đảm',
    customerCode: 'CIF661029',
    customerName: 'CÔNG TY TNHH KHO VẬN TÂN PHÁT',
    branchCode: 'VN0010437',
    branchName: 'VPBANK SONG CONG',
    createdBy: 'minhhp',
    amount: '2,400,000,000 VND',
    assignee: null,
    candidateRoles: ['NCLOS B CO'],
    priority: 'LOW',
    slaHours: 18,
    startedAt: '17/05/2026 09:20:11',
    dueAt: '18/05/2026 03:20:11',
    status: 'UNASSIGNED',
    history: [
      { id: 'h_9', timestamp: '17/05/2026 09:20:11', actor: 'minhhp', stepName: 'Khởi tạo yêu cầu ADC', action: 'SUBMIT', note: 'Giải ngân qua kênh đối tác logistics' },
    ],
    formFields: [
      { id: 'f_adc_ref', label: 'Mã đối soát Core Banking', type: 'text', value: 'CORE-ADC-88291' },
      { id: 'f_adc_ok', label: 'Xác nhận khớp chứng từ hóa đơn', type: 'checkbox', value: true }
    ]
  },
  {
    id: 'task_008',
    instanceId: '6755399452495510',
    recordCode: 'LC-2026-00349',
    productCode: 'LC',
    productName: 'LC',
    applicationCode: 'LC_IMPORT',
    applicationName: 'LC - Thanh toán bộ chứng từ',
    processKey: 'LC',
    processName: 'THƯ TÍN DỤNG NHẬP KHẨU (LC)',
    taskName: 'Kiểm tra bộ chứng từ UCP 600',
    customerCode: 'CIF330198',
    customerName: 'CÔNG TY CP XUẤT NHẬP KHẨU NAM VIỆT',
    branchCode: 'VN0010205',
    branchName: 'CN SÀI GÒN',
    createdBy: 'ngocdt',
    amount: '15,200,000,000 VND',
    assignee: 'bachdt2',
    candidateRoles: ['NCLOS B KS2', 'NCLOS CA'],
    priority: 'HIGH',
    slaHours: 8,
    startedAt: '16/05/2026 15:40:00',
    dueAt: '16/05/2026 23:40:00',
    status: 'ASSIGNED',
    history: [
      { id: 'h_10', timestamp: '16/05/2026 15:40:00', actor: 'ngocdt', stepName: 'Tiếp nhận bộ chứng từ SWIFT MT700', action: 'SUBMIT', note: 'Bộ chứng từ vận đơn gốc đã về chi nhánh' },
    ],
    formFields: [
      { id: 'f_lc_no', label: 'Số L/C tham chiếu', type: 'text', value: 'ILC260500349VN' },
      { id: 'f_lc_note', label: 'Ghi chú kiểm tra bất hợp lệ', type: 'textarea', value: 'Chứng từ hoàn hảo, không phát sinh discrepancy.' }
    ]
  },
  {
    id: 'task_009',
    instanceId: '6755399452498801',
    recordCode: 'INS-2026-00118',
    productCode: 'INSURANCE_COMPLIANCE',
    productName: 'Insurance Compliance',
    applicationCode: 'INS_VERIFY',
    applicationName: 'Kiểm tra hợp đồng bảo hiểm',
    processKey: 'INS',
    processName: 'KIỂM SOÁT TUÂN THỦ BẢO HIỂM',
    taskName: 'Xác minh quyền thụ hưởng NH',
    customerCode: 'CIF904112',
    customerName: 'CÔNG TY TNHH DỆT MAY HƯNG THỊNH',
    branchCode: 'VN0010110',
    branchName: 'CN HOÀN KIẾM',
    createdBy: 'ext-cmc-thamnth',
    amount: '5,600,000,000 VND',
    assignee: 'tambv',
    candidateRoles: ['NCLOS B KS2'],
    priority: 'MEDIUM',
    slaHours: 36,
    startedAt: '15/05/2026 11:12:45',
    dueAt: '16/05/2026 23:12:45',
    status: 'ASSIGNED',
    history: [
      { id: 'h_11', timestamp: '15/05/2026 11:12:45', actor: 'ext-cmc-thamnth', stepName: 'Nộp tái tục hợp đồng bảo hiểm', action: 'SUBMIT', note: 'Bảo hiểm cháy nổ nhà xưởng 2026–2027' },
    ],
    formFields: [
      { id: 'f_ins_company', label: 'Công ty bảo hiểm', type: 'text', value: 'Bảo Việt Doanh nghiệp' },
      { id: 'f_ins_beneficiary', label: 'Đã chuyển quyền thụ hưởng cho Ngân hàng', type: 'checkbox', value: true }
    ]
  },
  {
    id: 'task_010',
    instanceId: '6755399452499924',
    recordCode: 'BCLC-2026-00804',
    productCode: 'BCLC',
    productName: 'BCLC',
    applicationCode: 'BCLC_LIMIT',
    applicationName: 'BCLC - Cấp hạn mức tuần hoàn',
    processKey: 'BCLC',
    processName: 'HẠN MỨC TÍN DỤNG TUẦN HOÀN',
    taskName: 'Phê duyệt hạn mức tuần hoàn',
    customerCode: 'CIF228419',
    customerName: 'CÔNG TY CP THƯƠNG MẠI ĐIỆN TỬ VIỆT',
    branchCode: 'VN0010001',
    branchName: 'CN HỘI SỞ CHÍNH',
    createdBy: 'huydq30',
    amount: '9,500,000,000 VND',
    assignee: null,
    candidateRoles: ['NCLOS CA', 'NCLOS ADMIN'],
    priority: 'MEDIUM',
    slaHours: 16,
    startedAt: '14/05/2026 08:50:19',
    dueAt: '15/05/2026 00:50:19',
    status: 'UNASSIGNED',
    history: [
      { id: 'h_12', timestamp: '14/05/2026 08:50:19', actor: 'huydq30', stepName: 'Đề xuất tái cấp BCLC', action: 'SUBMIT', note: 'Gia hạn hạn mức 12 tháng' },
    ],
    formFields: [
      { id: 'f_bclc_limit', label: 'Hạn mức đề xuất', type: 'text', value: '9,500,000,000 VND' },
      { id: 'f_bclc_ok', label: 'Đạt chuẩn chấm điểm tín dụng nội bộ', type: 'checkbox', value: true }
    ]
  },
  {
    id: 'task_011',
    instanceId: '6755399452499991',
    recordCode: 'ELD-2026-00215',
    productCode: 'ELD',
    productName: 'ELD',
    applicationCode: 'ELD_FAST',
    applicationName: 'ELD - Giải ngân trực tuyến',
    processKey: 'ELD',
    processName: 'GIẢI NGÂN TRỰC TUYẾN (ELD)',
    taskName: 'Hoàn tất giải ngân tự động',
    customerCode: 'CIF410982',
    customerName: 'CÔNG TY TNHH THIẾT BỊ Y TẾ MINH ANH',
    branchCode: 'VN0010012',
    branchName: 'CN THĂNG LONG',
    createdBy: 'lannt',
    amount: '1,950,000,000 VND',
    assignee: 'tambv',
    candidateRoles: ['NCLOS B CO'],
    priority: 'LOW',
    slaHours: 24,
    startedAt: '10/05/2026 16:10:05',
    dueAt: '11/05/2026 16:10:05',
    status: 'COMPLETED',
    history: [
      { id: 'h_13', timestamp: '10/05/2026 16:10:05', actor: 'lannt', stepName: 'Khởi tạo ELD', action: 'SUBMIT', note: 'Giải ngân online theo hạn mức đã duyệt' },
      { id: 'h_14', timestamp: '10/05/2026 17:02:18', actor: 'tambv', stepName: 'Hoàn tất giải ngân tự động', action: 'APPROVE', note: 'Đã phê duyệt & hạch toán giải ngân thành công' },
    ],
    formFields: [
      { id: 'f_eld_acc', label: 'Tài khoản thụ hưởng', type: 'text', value: '11020088991234 - VPBANK' },
      { id: 'f_eld_ack', label: 'Đã đối soát chữ ký số doanh nghiệp', type: 'checkbox', value: true }
    ]
  }
];

export const NCLOS_HEATMAP_DATA: Record<string, TaskHeatmapData> = {
  nclos_thamdinh1: {
    elementId: 'nclos_thamdinh1',
    elementName: 'THAM DINH 1',
    totalInstances: 139,
    avgProcTimeHours: 3.44,
    overThresholdCount: 46,
    underThresholdCount: 64,
    totalProcHours: 7.1,
    avgWaitHours: 0.39,
    totalWaitHours: 53.89,
    colorGrade: 'purple'
  },
  nclos_thamdinh2: {
    elementId: 'nclos_thamdinh2',
    elementName: 'THAM DINH 2',
    totalInstances: 112,
    avgProcTimeHours: 4.12,
    overThresholdCount: 52,
    underThresholdCount: 60,
    totalProcHours: 8.6,
    avgWaitHours: 0.55,
    totalWaitHours: 61.2,
    colorGrade: 'purple'
  },
  nclos_teamlead_phanbo: {
    elementId: 'nclos_teamlead_phanbo',
    elementName: 'B TEAM LEAD PHAN BO',
    totalInstances: 185,
    avgProcTimeHours: 1.15,
    overThresholdCount: 12,
    underThresholdCount: 173,
    totalProcHours: 3.2,
    avgWaitHours: 0.12,
    totalWaitHours: 22.4,
    colorGrade: 'green'
  },
  nclos_b_thamdinh1: {
    elementId: 'nclos_b_thamdinh1',
    elementName: 'B THAM DINH 1',
    totalInstances: 98,
    avgProcTimeHours: 2.85,
    overThresholdCount: 28,
    underThresholdCount: 70,
    totalProcHours: 5.4,
    avgWaitHours: 0.28,
    totalWaitHours: 27.5,
    colorGrade: 'yellow'
  },
  nclos_b_thamdinh2: {
    elementId: 'nclos_b_thamdinh2',
    elementName: 'B THAM DINH 2',
    totalInstances: 84,
    avgProcTimeHours: 3.8,
    overThresholdCount: 35,
    underThresholdCount: 49,
    totalProcHours: 6.9,
    avgWaitHours: 0.42,
    totalWaitHours: 35.1,
    colorGrade: 'purple'
  },
  nclos_pheduyet_thucdia: {
    elementId: 'nclos_pheduyet_thucdia',
    elementName: 'PHE DUYET DE XUAT THUC DIA',
    totalInstances: 76,
    avgProcTimeHours: 1.95,
    overThresholdCount: 14,
    underThresholdCount: 62,
    totalProcHours: 2.7,
    avgWaitHours: 0.18,
    totalWaitHours: 13.9,
    colorGrade: 'green'
  },
  nclos_thucdia: {
    elementId: 'nclos_thucdia',
    elementName: 'THUC DIA',
    totalInstances: 63,
    avgProcTimeHours: 6.5,
    overThresholdCount: 42,
    underThresholdCount: 21,
    totalProcHours: 14.8,
    avgWaitHours: 1.2,
    totalWaitHours: 75.6,
    colorGrade: 'orange'
  },
  nclos_kiemsoat1: {
    elementId: 'nclos_kiemsoat1',
    elementName: 'B KIEM SOAT CAP 1',
    totalInstances: 104,
    avgProcTimeHours: 2.1,
    overThresholdCount: 19,
    underThresholdCount: 85,
    totalProcHours: 4.1,
    avgWaitHours: 0.22,
    totalWaitHours: 23.0,
    colorGrade: 'green'
  }
};

export const INITIAL_ENDPOINTS: EndpointConfig[] = [
  {
    id: 'ep_1',
    serviceName: 'PSCF TaskView',
    serviceType: 'Task View',
    endpointUrl: 'https://ecm.aws.ecmbpm.vn/api/v1/pscf/tasks/view',
    httpMethod: 'GET',
    authType: 'NONE',
    active: true
  },
  {
    id: 'ep_2',
    serviceName: 'LC VIEW',
    serviceType: 'Task View',
    endpointUrl: 'https://ecm.aws.ecmbpm.vn/api/v1/trade/lc/view',
    httpMethod: 'GET',
    authType: 'NONE',
    active: true
  },
  {
    id: 'ep_3',
    serviceName: 'TFE VIEW',
    serviceType: 'Task View',
    endpointUrl: 'https://ecm.aws.ecmbpm.vn/api/v1/trade/tfe/view',
    httpMethod: 'GET',
    authType: 'NONE',
    active: true
  },
  {
    id: 'ep_4',
    serviceName: 'SCF VIEW',
    serviceType: 'Task View',
    endpointUrl: 'https://ecm.aws.ecmbpm.vn/api/v1/scf/chain/view',
    httpMethod: 'GET',
    authType: 'NONE',
    active: true
  },
  {
    id: 'ep_5',
    serviceName: 'Retail Bio Task View',
    serviceType: 'Task View',
    endpointUrl: 'https://ecm.aws.ecmbpm.vn/api/v1/retail/bio/view',
    httpMethod: 'GET',
    authType: 'NONE',
    active: true
  },
  {
    id: 'ep_6',
    serviceName: 'BPDP View',
    serviceType: 'Task View',
    endpointUrl: 'https://ecm.aws.ecmbpm.vn/api/v1/bpdp/approval/view',
    httpMethod: 'GET',
    authType: 'NONE',
    active: true
  },
  {
    id: 'ep_7',
    serviceName: 'BG TaskView',
    serviceType: 'Task View',
    endpointUrl: 'https://ecm.aws.ecmbpm.vn/api/v1/bank-guarantee/view',
    httpMethod: 'GET',
    authType: 'NONE',
    active: true
  }
];

export const INITIAL_PROCESS_RBAC: ProcessRBACDefinition[] = [
  {
    processKey: 'NCLOS',
    processName: 'NCLOS – Thẩm định & Phê duyệt tín dụng',
    category: 'Tín dụng SME',
    roles: ['NCLOS ADMIN', 'NCLOS CA', 'NCLOS B CO', 'NCLOS SALE', 'NCLOS FA', 'NCLOS B KS2'],
    rolePermissions: [
      { role: 'NCLOS ADMIN', actions: ['VIEW', 'START', 'DEPLOY', 'TERMINATE'] },
      { role: 'NCLOS CA', actions: ['VIEW', 'START'] },
      { role: 'NCLOS B CO', actions: ['VIEW', 'START'] },
      { role: 'NCLOS SALE', actions: ['VIEW', 'START'] },
      { role: 'NCLOS B KS2', actions: ['VIEW'] },
      { role: 'NCLOS FA', actions: ['VIEW'] }
    ],
    totalElements: 33,
    totalQueues: 4
  },
  {
    processKey: 'SDD',
    processName: 'GIẢI NGÂN (SDD) – Vốn lưu động & dự án',
    category: 'Giải ngân & Khế ước',
    roles: ['NCLOS ADMIN', 'NCLOS CA', 'NCLOS B KS2', 'NCLOS SALE', 'NCLOS B TLCO'],
    rolePermissions: [
      { role: 'NCLOS ADMIN', actions: ['VIEW', 'START', 'DEPLOY', 'TERMINATE'] },
      { role: 'NCLOS CA', actions: ['VIEW', 'START'] },
      { role: 'NCLOS B KS2', actions: ['VIEW'] },
      { role: 'NCLOS SALE', actions: ['VIEW', 'START'] },
      { role: 'NCLOS B TLCO', actions: ['VIEW', 'START'] }
    ],
    totalElements: 26,
    totalQueues: 3
  },
  {
    processKey: 'PSCF',
    processName: 'PSCF – Chuỗi tài trợ ô tô sau giải ngân',
    category: 'Tài trợ chuỗi',
    roles: ['NCLOS ADMIN', 'NCLOS SALE', 'NCLOS B CO'],
    rolePermissions: [
      { role: 'NCLOS ADMIN', actions: ['VIEW', 'START', 'DEPLOY', 'TERMINATE'] },
      { role: 'NCLOS SALE', actions: ['VIEW', 'START'] },
      { role: 'NCLOS B CO', actions: ['VIEW'] }
    ],
    totalElements: 13,
    totalQueues: 2
  },
  {
    processKey: 'ISM',
    processName: 'ISM – Quản lý hạn mức tín dụng tập đoàn',
    category: 'Quản trị rủi ro',
    roles: ['NCLOS ADMIN', 'NCLOS CA'],
    rolePermissions: [
      { role: 'NCLOS ADMIN', actions: ['VIEW', 'START', 'DEPLOY', 'TERMINATE'] },
      { role: 'NCLOS CA', actions: ['VIEW'] }
    ],
    totalElements: 7,
    totalQueues: 1
  }
];

export const INITIAL_RBAC_ITEMS: RBACItem[] = [
  { 
    id: 'rbac_1', 
    processKey: 'NCLOS', 
    name: 'Tìm kiếm hồ sơ chung', 
    type: 'Queue', 
    elementType: 'Query · 0 element', 
    roles: ['NCLOS ADMIN'],
    rolePermissions: [
      { role: 'NCLOS ADMIN', actions: ['VIEW', 'EXECUTE', 'REASSIGN'] }
    ],
    filters: 0,
    queryExpression: 'status IN ("ACTIVE", "PENDING")',
    description: 'Hàng đợi tìm kiếm toàn bộ hồ sơ đang hoạt động trên hệ thống'
  },
  { 
    id: 'rbac_2', 
    processKey: 'NCLOS', 
    name: 'B CHUYEN GIA PHE DUYET', 
    type: 'Element', 
    elementType: 'bpmn:userTask', 
    roles: ['NCLOS ADMIN', 'NCLOS B CA'], 
    rolePermissions: [
      { role: 'NCLOS ADMIN', actions: ['VIEW', 'EXECUTE', 'REASSIGN', 'CANCEL'] },
      { role: 'NCLOS B CA', actions: ['VIEW', 'EXECUTE'] }
    ],
    filters: 1,
    filterRules: [
      { id: 'f_1', field: 'loanAmount', operator: '<=', value: '15000000000', expression: 'loanAmount <= 15000000000 VND' }
    ],
    description: 'Chuyên gia cấp cao phê duyệt hạn mức và lãi suất tín dụng đặc biệt'
  },
  { 
    id: 'rbac_3', 
    processKey: 'NCLOS', 
    name: 'B KIEM SOAT CAP 1', 
    type: 'Element', 
    elementType: 'bpmn:userTask', 
    roles: ['NCLOS ADMIN'], 
    rolePermissions: [
      { role: 'NCLOS ADMIN', actions: ['VIEW', 'EXECUTE', 'REASSIGN'] }
    ],
    filters: 0,
    description: 'Kiểm soát hồ sơ tuân thủ quy chuẩn tín dụng sơ bộ'
  },
  { 
    id: 'rbac_4', 
    processKey: 'NCLOS', 
    name: 'B KIEM SOAT CAP 2', 
    type: 'Element', 
    elementType: 'bpmn:userTask', 
    roles: ['NCLOS B KS2'], 
    rolePermissions: [
      { role: 'NCLOS B KS2', actions: ['VIEW', 'EXECUTE'] }
    ],
    filters: 0,
    description: 'Kiểm soát viên chuyên trách thẩm định pháp lý và điều kiện giải ngân'
  },
  { 
    id: 'rbac_5', 
    processKey: 'NCLOS', 
    name: 'B TEAM LEAD PHAN BO', 
    type: 'Element', 
    elementType: 'bpmn:userTask', 
    roles: ['NCLOS B TLCO'], 
    rolePermissions: [
      { role: 'NCLOS B TLCO', actions: ['VIEW', 'EXECUTE', 'REASSIGN'] }
    ],
    filters: 0,
    description: 'Trưởng nhóm thẩm định phân bổ hồ sơ cho chuyên viên theo tải công việc'
  },
  { 
    id: 'rbac_6', 
    processKey: 'NCLOS', 
    name: 'B THAM DINH 1', 
    type: 'Element', 
    elementType: 'bpmn:userTask', 
    roles: ['NCLOS B CO'], 
    rolePermissions: [
      { role: 'NCLOS B CO', actions: ['VIEW', 'EXECUTE'] }
    ],
    filters: 0,
    description: 'Thẩm định hồ sơ khách hàng, phân tích báo cáo tài chính và lưu chuyển tiền tệ'
  },
  { 
    id: 'rbac_7', 
    processKey: 'NCLOS', 
    name: 'B THAM DINH 2', 
    type: 'Element', 
    elementType: 'bpmn:userTask', 
    roles: ['NCLOS B CO'], 
    rolePermissions: [
      { role: 'NCLOS B CO', actions: ['VIEW', 'EXECUTE'] }
    ],
    filters: 0,
    description: 'Thẩm định tài sản bảo đảm và phương án kinh doanh dự kiến'
  },
  { 
    id: 'rbac_8', 
    processKey: 'NCLOS', 
    name: 'B THU KY HDTD', 
    type: 'Element', 
    elementType: 'bpmn:userTask', 
    roles: ['NCLOS B TK'], 
    rolePermissions: [
      { role: 'NCLOS B TK', actions: ['VIEW', 'EXECUTE'] }
    ],
    filters: 0,
    description: 'Thư ký Hội đồng tín dụng tổng hợp tờ trình và nghị quyết phê duyệt'
  },
  { 
    id: 'rbac_9', 
    processKey: 'NCLOS', 
    name: 'BO SUNG HO SO SME', 
    type: 'Element', 
    elementType: 'bpmn:userTask', 
    roles: ['NCLOS SALE'], 
    rolePermissions: [
      { role: 'NCLOS SALE', actions: ['VIEW', 'EXECUTE'] }
    ],
    filters: 0,
    description: 'Yêu cầu doanh nghiệp SME bổ sung tài liệu và chứng từ chứng minh tài chính'
  },
  { 
    id: 'rbac_10', 
    processKey: 'NCLOS', 
    name: 'CBBH NHAP THONG TIN', 
    type: 'Element', 
    elementType: 'bpmn:userTask', 
    roles: ['NCLOS SALE'], 
    rolePermissions: [
      { role: 'NCLOS SALE', actions: ['VIEW', 'EXECUTE'] }
    ],
    filters: 0,
    description: 'Cán bộ quản lý quan hệ khách hàng nhập liệu sơ bộ đề xuất vay'
  },
  { 
    id: 'rbac_11', 
    processKey: 'NCLOS', 
    name: 'HOAN THANH', 
    type: 'Element', 
    elementType: 'bpmn:userTask', 
    roles: ['NCLOS SALE', 'NCLOS ADMIN'], 
    rolePermissions: [
      { role: 'NCLOS SALE', actions: ['VIEW'] },
      { role: 'NCLOS ADMIN', actions: ['VIEW'] }
    ],
    filters: 0,
    description: 'Thông báo kết quả và đóng quy trình thẩm định'
  },
  { 
    id: 'rbac_12', 
    processKey: 'NCLOS', 
    name: 'PHE DUYET', 
    type: 'Element', 
    elementType: 'bpmn:userTask', 
    roles: ['NCLOS CA'], 
    rolePermissions: [
      { role: 'NCLOS CA', actions: ['VIEW', 'EXECUTE', 'CANCEL'] }
    ],
    filters: 0,
    description: 'Cấp có thẩm quyền phê duyệt phê duyệt cấp tín dụng chính thức'
  },
  { 
    id: 'rbac_13', 
    processKey: 'NCLOS', 
    name: 'PHE DUYET DE XUAT THUC DIA', 
    type: 'Element', 
    elementType: 'bpmn:userTask', 
    roles: ['NCLOS FA'], 
    rolePermissions: [
      { role: 'NCLOS FA', actions: ['VIEW', 'EXECUTE'] }
    ],
    filters: 0,
    description: 'Phê duyệt kế hoạch khảo sát thực tế cơ sở sản xuất kinh doanh'
  },
];

export const STANDARD_USER_ATTRIBUTE_KEYS: Array<{ key: string; description: string; placeholder: string }> = [
  { key: 'DAO', description: 'Mã cán bộ định danh hệ thống Core Banking (Department Account Officer)', placeholder: 'VD: DAO_HN_0128' },
  { key: 'Region', description: 'Khu vực / Vùng kinh doanh phụ trách', placeholder: 'VD: Miền Bắc (MB)' },
  { key: 'Branch', description: 'Mã hoặc tên Chi nhánh chính quản lý hồ sơ', placeholder: 'VD: CN Hội Sở - 001' },
  { key: 'Sub Branch', description: 'Phòng Giao Dịch trực thuộc Chi nhánh', placeholder: 'VD: PGD Cầu Giấy - 014' },
  { key: 'Team', description: 'Tổ / Nhóm xử lý nghiệp vụ hoặc phê duyệt', placeholder: 'VD: SME_Underwriting_02' },
  { key: 'Segment', description: 'Phân khúc khách hàng được phép thao tác', placeholder: 'VD: SME / CIB / Retail' },
];

export const buildDefaultUserAttributes = (values?: Partial<Record<string, string>>) =>
  STANDARD_USER_ATTRIBUTE_KEYS.map((item, idx) => ({
    id: `attr_std_${idx}_${item.key.toLowerCase().replace(/\s+/g, '_')}`,
    key: item.key,
    value: values?.[item.key] ?? '',
    description: item.description,
    isStandard: true,
  }));

export const INITIAL_USERS: UserAccount[] = [
  {
    id: 'u_0',
    username: 'huydq30',
    fullName: 'Duong Quang Huy',
    email: 'huydq30@ecmbpm.vn',
    phone: '0912 845 309',
    provider: 'SSO',
    department: 'Phòng Kiến trúc & Vận hành BPM',
    center: 'Trung tâm Chuyển đổi số',
    division: 'Khối Công nghệ & Vận hành',
    jobTitle: 'Senior Operations Specialist',
    roles: ['NCLOS ADMIN', 'NCLOS CA'],
    status: 'ACTIVE',
    lastLogin: '19/05/2026 14:32',
    mfaEnabled: true,
    attributes: buildDefaultUserAttributes({
      DAO: 'DAO00482',
      Region: 'Miền Bắc',
      Branch: 'Hội Sở Chính',
      'Sub Branch': '',
      Team: 'BPM Core Ops',
      Segment: 'SME',
    }),
  },
  {
    id: 'u_1',
    username: 'daohanh',
    fullName: 'Đào Hạnh (Admin)',
    email: 'daohanh.forwork@gmail.com',
    phone: '0988 102 456',
    provider: 'SSO',
    department: 'BPM Center of Excellence',
    center: 'Trung tâm Nền tảng Số',
    division: 'Khối Công nghệ Thông tin',
    jobTitle: 'BPM Platform Architect',
    roles: ['SUPER_ADMIN', 'NCLOS ADMIN'],
    status: 'ACTIVE',
    lastLogin: '19/05/2026 14:27',
    mfaEnabled: true,
    attributes: buildDefaultUserAttributes({
      DAO: 'DAO00001',
      Region: 'Toàn quốc',
      Branch: 'Hội Sở Chính',
      'Sub Branch': 'HO-000',
      Team: 'CoE Architecture',
      Segment: 'ALL',
    }),
  },
  {
    id: 'u_2',
    username: 'tambv',
    fullName: 'Bùi Văn Tâm',
    email: 'tambv@ecmbpm.vn',
    phone: '0904 512 890',
    provider: 'SSO',
    department: 'Khối Quản trị Tín dụng SME',
    center: 'Trung tâm Phê duyệt Tín dụng',
    division: 'Khối Quản trị Rủi ro',
    jobTitle: 'Chuyên gia Phê duyệt Cao cấp',
    roles: ['NCLOS CA', 'NCLOS ADMIN'],
    status: 'ACTIVE',
    lastLogin: '19/05/2026 14:15',
    mfaEnabled: true,
    attributes: buildDefaultUserAttributes({
      DAO: 'DAO00118',
      Region: 'Miền Bắc',
      Branch: 'CN Thăng Long',
      'Sub Branch': 'PGD Mỹ Đình',
      Team: 'SME Credit Approval',
      Segment: 'SME',
    }),
  },
  {
    id: 'u_3',
    username: 'lannt',
    fullName: 'Nguyễn Thị Lan',
    email: 'lannt@ecmbpm.vn',
    phone: '0973 221 904',
    provider: 'SSO',
    department: 'Phòng Thẩm định Tín dụng 1',
    center: 'Trung tâm Thẩm định Miền Bắc',
    division: 'Khối Tín dụng Doanh nghiệp',
    jobTitle: 'Chuyên viên Thẩm định',
    roles: ['NCLOS B CO'],
    status: 'ACTIVE',
    lastLogin: '19/05/2026 13:50',
    mfaEnabled: true,
    attributes: buildDefaultUserAttributes({
      DAO: 'DAO00245',
      Region: 'Miền Bắc',
      Branch: 'CN Hoàn Kiếm',
      'Sub Branch': 'PGD Tràng Tiền',
      Team: 'Underwriting Team 1',
      Segment: 'SME',
    }),
  },
  {
    id: 'u_4',
    username: 'minhhp',
    fullName: 'Hoàng Phúc Minh',
    email: 'minhhp@ecmbpm.vn',
    phone: '0936 778 214',
    provider: 'LDAP',
    department: 'Phòng Kiểm soát Tín dụng',
    center: 'Trung tâm Vận hành Tín dụng',
    division: 'Khối Vận hành',
    jobTitle: 'Kiểm soát viên Tín dụng Cấp 2',
    roles: ['NCLOS B KS2'],
    status: 'ACTIVE',
    lastLogin: '19/05/2026 12:40',
    mfaEnabled: true,
    attributes: buildDefaultUserAttributes({
      DAO: 'DAO00309',
      Region: 'Miền Nam',
      Branch: 'CN TP.HCM',
      'Sub Branch': 'PGD Quận 1',
      Team: 'Credit Control KS2',
      Segment: 'CIB',
    }),
  },
  {
    id: 'u_5',
    username: 'tuandm',
    fullName: 'Đặng Minh Tuấn',
    email: 'tuandm@ecmbpm.vn',
    phone: '0918 654 120',
    provider: 'SSO',
    department: 'Khối Khách hàng Doanh nghiệp',
    center: 'Trung tâm Kinh doanh CIB',
    division: 'Khối Khách hàng Doanh nghiệp',
    jobTitle: 'Chuyên viên QHKH Doanh nghiệp (RM)',
    roles: ['NCLOS SALE'],
    status: 'ACTIVE',
    lastLogin: '19/05/2026 14:02',
    mfaEnabled: false,
    attributes: buildDefaultUserAttributes({
      DAO: 'DAO00512',
      Region: 'Miền Nam',
      Branch: 'CN Bến Thành',
      'Sub Branch': 'PGD Phú Nhuận',
      Team: 'CIB Sales 03',
      Segment: 'CIB',
    }),
  },
  {
    id: 'u_6',
    username: 'ngocdt',
    fullName: 'Đỗ Thị Ngọc',
    email: 'ngocdt@ecmbpm.vn',
    phone: '0965 330 781',
    provider: 'SSO',
    department: 'Ban Thư ký Hội đồng Tín dụng',
    center: 'Văn phòng Hội đồng Tín dụng',
    division: 'Khối Quản trị Rủi ro',
    jobTitle: 'Thư ký Hội đồng Tín dụng',
    roles: ['NCLOS B TK'],
    status: 'ACTIVE',
    lastLogin: '18/05/2026 17:30',
    mfaEnabled: true,
    attributes: buildDefaultUserAttributes({
      DAO: 'DAO00189',
      Region: 'Toàn quốc',
      Branch: 'Hội Sở Chính',
      'Sub Branch': '',
      Team: 'Credit Committee Sec',
      Segment: 'SME / CIB',
    }),
  },
  {
    id: 'u_7',
    username: 'quangnv',
    fullName: 'Nguyễn Văn Quang',
    email: 'quangnv@ecmbpm.vn',
    phone: '0909 441 882',
    provider: 'LOCAL',
    department: 'Chi nhánh Sài Gòn',
    center: 'Vùng Đông Nam Bộ',
    division: 'Khối Bán lẻ',
    jobTitle: 'Chuyên viên QHKH',
    roles: ['NCLOS SALE'],
    status: 'LOCKED',
    lastLogin: '10/05/2026 08:20',
    mfaEnabled: false,
    attributes: buildDefaultUserAttributes({
      DAO: 'DAO00741',
      Region: 'Miền Nam',
      Branch: 'CN Sài Gòn',
      'Sub Branch': 'PGD Tân Bình',
      Team: 'Retail Sales 01',
      Segment: 'Retail',
    }),
  },
  {
    id: 'u_8',
    username: 'thuyptt',
    fullName: 'Phạm Thị Thu Thủy',
    email: 'thuyptt@ecmbpm.vn',
    phone: '0981 552 019',
    provider: 'SSO',
    department: 'Chi nhánh Hà Nội',
    center: 'Vùng Hà Nội 1',
    division: 'Khối Tín dụng Doanh nghiệp',
    jobTitle: 'Chuyên viên Thẩm định',
    roles: ['NCLOS B CO'],
    status: 'LOCKED',
    lastLogin: '05/05/2026 16:00',
    mfaEnabled: true,
    attributes: buildDefaultUserAttributes({
      DAO: 'DAO00612',
      Region: 'Miền Bắc',
      Branch: 'CN Hà Nội',
      'Sub Branch': 'PGD Đống Đa',
      Team: 'Underwriting Team 2',
      Segment: 'SME',
    }),
  },
];

export const INITIAL_ALLOCATION_RULES: AllocationRule[] = [
  {
    id: 'alloc_1',
    name: 'Phân bổ thẩm định theo tải công việc (Workload Balancing)',
    processKey: 'NCLOS',
    stepName: 'B THAM DINH 1',
    strategy: 'WORKLOAD_BALANCING',
    targetGroup: 'NCLOS B CO',
    maxActivePerUser: 5,
    autoEscalateHours: 4,
    active: true
  },
  {
    id: 'alloc_2',
    name: 'Phân bổ tiếp nhận hồ sơ vòng tròn (Round Robin)',
    processKey: 'SDD',
    stepName: 'TIEP NHAN HO SO',
    strategy: 'ROUND_ROBIN',
    targetGroup: 'NCLOS B TLCO',
    maxActivePerUser: 8,
    autoEscalateHours: 2,
    active: true
  },
  {
    id: 'alloc_3',
    name: 'Phân bổ thẩm định chuyên sâu theo kỹ năng (Skill-based)',
    processKey: 'SDD',
    stepName: 'KSV CSO PHE DUYET',
    strategy: 'SKILL_BASED',
    targetGroup: 'NCLOS CA',
    maxActivePerUser: 3,
    autoEscalateHours: 12,
    active: true
  }
];

export const INITIAL_RBAC_AUDIT_LOGS: RBACAuditLogEntry[] = [
  {
    id: 'audit_1001',
    timestamp: '19/05/2026 14:35:12',
    actor: 'tambv (Bùi Văn Tâm)',
    actorRole: 'NCLOS ADMIN',
    processKey: 'NCLOS',
    targetType: 'Element',
    targetName: 'B CHUYEN GIA PHE DUYET',
    actionType: 'ROLE_ASSIGNED',
    details: 'Gán vai trò [NCLOS B CA] với các quyền thực thi [VIEW, EXECUTE]',
    previousState: 'Roles: [NCLOS ADMIN]',
    newState: 'Roles: [NCLOS ADMIN, NCLOS B CA]'
  },
  {
    id: 'audit_1002',
    timestamp: '19/05/2026 14:22:45',
    actor: 'daohanh (Admin CoE)',
    actorRole: 'SUPER_ADMIN',
    processKey: 'NCLOS',
    targetType: 'Element',
    targetName: 'B CHUYEN GIA PHE DUYET',
    actionType: 'FILTER_MODIFIED',
    details: 'Cập nhật bộ lọc điều kiện thực thi: loanAmount <= 15000000000 VND',
    previousState: 'Filter: None',
    newState: 'Filter: loanAmount <= 15000000000 VND'
  },
  {
    id: 'audit_1003',
    timestamp: '19/05/2026 13:58:30',
    actor: 'tambv (Bùi Văn Tâm)',
    actorRole: 'NCLOS ADMIN',
    processKey: 'NCLOS',
    targetType: 'Queue',
    targetName: 'Hàng đợi hồ sơ VIP SME',
    actionType: 'QUEUE_CREATED',
    details: 'Tạo mới work queue lọc hồ sơ hạn mức >= 5,000,000,000 VND gán cho [NCLOS ADMIN, NCLOS CA]',
    newState: 'Queue: Hàng đợi hồ sơ VIP SME (amount >= 5B)'
  },
  {
    id: 'audit_1004',
    timestamp: '19/05/2026 12:45:10',
    actor: 'daohanh (Admin CoE)',
    actorRole: 'SUPER_ADMIN',
    processKey: 'SDD',
    targetType: 'Process',
    targetName: 'GIẢI NGÂN (SDD)',
    actionType: 'PROCESS_PERM_UPDATED',
    details: 'Cấp quyền [START, VIEW, DEPLOY] trên toàn bộ quy trình cho [NCLOS B TLCO]',
    previousState: 'Actions: [VIEW]',
    newState: 'Actions: [START, VIEW, DEPLOY]'
  },
  {
    id: 'audit_1005',
    timestamp: '19/05/2026 11:10:04',
    actor: 'tambv (Bùi Văn Tâm)',
    actorRole: 'NCLOS ADMIN',
    processKey: 'NCLOS',
    targetType: 'Element',
    targetName: 'PHE DUYET',
    actionType: 'ACTION_UPDATED',
    details: 'Bổ sung quyền [CANCEL] (Từ chối/hủy hồ sơ) cho vai trò [NCLOS CA]',
    previousState: 'Actions: [VIEW, EXECUTE]',
    newState: 'Actions: [VIEW, EXECUTE, CANCEL]'
  },
  {
    id: 'audit_1006',
    timestamp: '18/05/2026 16:30:20',
    actor: 'tambv (Bùi Văn Tâm)',
    actorRole: 'NCLOS ADMIN',
    processKey: 'NCLOS',
    targetType: 'Element',
    targetName: 'BO SUNG HO SO SME',
    actionType: 'ROLE_ASSIGNED',
    details: 'Phân quyền tiếp nhận bổ sung tài liệu cho vai trò [NCLOS SALE]',
    previousState: 'Roles: []',
    newState: 'Roles: [NCLOS SALE]'
  }
];
