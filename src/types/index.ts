export type Role =
  | 'beneficiary'
  | 'branch_officer'
  | 'field_inspector'
  | 'branch_manager'
  | 'land_agency'
  | 'branches_affairs';

export type RequestStatus =
  | 'draft'
  | 'pending_branch_officer'
  | 'pending_field_inspection'
  | 'pending_branch_manager'
  | 'referred_to_agencies'
  | 'pending_final_decision'
  | 'pending_branches_affairs'
  | 'pending_branches_affairs_approval'
  | 'returned_to_beneficiary'
  | 'returned_to_officer'
  | 'accepted'
  | 'rejected';

export type ApplicantType = 'owner' | 'tenant' | 'agent';
export type AreaUnit = 'hectare' | 'sqm';
export type Recommendation = 'approve' | 'reject' | 'conditional';

export interface User {
  id: string;
  nationalId: string;
  password: string;
  name: string;
  role: Role;
  roleLabel: string;
  mobile?: string;
  email?: string;
}

export interface Attachment {
  name: string;
  size: number;
  type: string;
  dataUrl: string;
  description?: string;
}

export interface AgriculturalRecord {
  id: string;
  recordNumber: string;
  farmName: string;
  ownerName: string;
  region: string;
  governorate: string;
  siteName: string;
  deedNumber: string;
  area: number;
  areaUnit: AreaUnit;
  latitude: string;
  longitude: string;
  currentUse: string;
  waterSource: string;
  cropType: string;
  suggestedSurveyNumber: string;
  surveyIssuer: string;
  surveyDate: string;
}

export interface AgencyOpinion {
  recommendation: Recommendation;
  text: string;
  submittedAt: string;
  submittedBy: string;
  submittedByRole: string;
}

export type SoilNature = 'طينية' | 'رملية' | 'مختلطة' | 'صخرية';
export type SalinityLevel = 'منخفض' | 'متوسط' | 'عالي' | 'pH';
export type FieldInspectionRecommendation =
  | 'موافقة'
  | 'موافقة مشروطة'
  | 'رفض';

export interface FieldInspectionReport {
  visitDate: string;
  inspectorName: string;
  scheduleNotes?: string;
  rescheduleReason?: string;
  soilNature?: SoilNature;
  salinityLevel?: SalinityLevel;
  phValue?: string;
  purposeConfirmation?: string;
  needsReclamationConfirmed?: boolean;
  noOtherUseIndicatorsConfirmed?: boolean;
  suitableForAgricultureConfirmed?: boolean;
  recommendation?: FieldInspectionRecommendation;
  technicalNotes?: string;
  submittedAt?: string;
}

export interface HistoryEntry {
  id: string;
  stage: string;
  actorName: string;
  actorRole: string;
  date: string;
  action: string;
  notes?: string;
}

export type IrrigationSource = 'آبار جوفية' | 'شبكة حكومية' | 'مياه أمطار' | 'أخرى';

export interface ReclamationRequest {
  id: string;
  requestNumber: string;
  status: RequestStatus;
  createdAt: string;
  updatedAt: string;
  beneficiaryId: string;
  fullName: string;
  nationalId: string;
  mobile: string;
  email: string;
  address?: string;
  applicantType: ApplicantType;
  region: string;
  governorate: string;
  siteName: string;
  deedNumber: string;
  applicantRole?: string;
  ownershipDocType?: string;
  ownershipDocNumber?: string;
  ownershipDocDate?: string;
  area: number;
  areaUnit: AreaUnit;
  latitude: string;
  longitude: string;
  coordinates?: string;
  soilType?: string;
  currentUse: string;
  waterSource: string;
  purposeAccepted?: boolean;
  reclamationPlan: string;
  levelingArea?: string;
  plannedCrops?: string;
  irrigationSources?: IrrigationSource[];
  irrigationOther?: string;
  commitmentsAccepted?: boolean;
  declarantName?: string;
  applicantSignature?: string;
  declarationDate?: string;
  surveyReport: Attachment | null;
  requiredAttachments?: Record<string, Attachment | null>;
  agriculturalRecordId?: string;
  agriculturalRecordNumber?: string;
  surveyNumber?: string;
  surveyVerified?: boolean;
  attachmentDescription?: string;
  obstacles?: string;
  notes?: string;
  returnReason?: string;
  rejectReason?: string;
  assignedFieldOfficer?: string;
  officerDirectives?: string;
  fieldInspection?: FieldInspectionReport;
  landAgencyOpinion?: AgencyOpinion;
  industryOpinion?: AgencyOpinion;
  referredToLand?: boolean;
  referredToIndustry?: boolean;
  history: HistoryEntry[];
}

export interface RequestFormData {
  fullName: string;
  nationalId: string;
  mobile: string;
  email: string;
  address: string;
  landLocation: string;
  deedNumber: string;
  applicantRole: string;
  ownershipDocType: string;
  ownershipDocNumber: string;
  ownershipDocDate: string;
  agriculturalRecordId: string;
  agriculturalRecordNumber: string;
  area: string;
  coordinates: string;
  soilType: string;
  currentUse: string;
  purposeAccepted: boolean;
  reclamationPlan: string;
  levelingArea: string;
  plannedCrops: string;
  irrigationSources: IrrigationSource[];
  irrigationOther: string;
  attachmentDescription: string;
  surveyReport: Attachment | null;
  requiredAttachments: Record<string, Attachment | null>;
  commitmentsAccepted: boolean;
}

export interface AppState {
  users: User[];
  requests: ReclamationRequest[];
  currentUserId: string | null;
  nextRequestSeq: number;
}
