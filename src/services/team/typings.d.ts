declare namespace Team {
  type Kind = 'salesperson' | 'agent';
  type Id = string;
  type Version = string | number;
  type Status = 'ENABLED' | 'DISABLED';
  type Rate = string | number;
  type Account = {
    userId: Id;
    username?: string | null;
    status?: number | null;
    available?: boolean;
  };
  type Profile = {
    id: Id;
    version: Version;
    name: string;
    phone?: string | null;
    remark?: string | null;
    status: Status;
    gmtCreate?: string;
    gmtModified?: string;
    createUser?: string;
    updateUser?: string;
    accountBinding?: Account | null;
  };
  type Agent = Profile & { salespersonCount: number };
  type Salesperson = Profile & {
    baseSalary?: Rate | null;
    commissionRate?: Rate | null;
    agentId?: Id | null;
    agentName?: string | null;
    agentStatus?: Status | null;
    agentCommissionShareRate?: Rate | null;
    agentProfitShareRate?: Rate | null;
  };
  type OwnSalesperson = Pick<Salesperson,
    'id' | 'name' | 'status' | 'agentCommissionShareRate' | 'agentProfitShareRate'>;
  type Query = {
    pageNum: number;
    pageSize: number;
    keyword?: string;
    status?: Status;
    accountBound?: boolean;
    agentId?: Id;
  };
  type Input = {
    baseSalary?: Rate;
    clearBaseSalary?: boolean;
    name: string;
    phone: string;
    remark: string;
    commissionRate?: Rate;
    agentId?: Id | null;
    agentCommissionShareRate?: Rate | null;
    agentProfitShareRate?: Rate | null;
    accountBinding?: { userId: Id | null };
  };
  type Reference = Pick<Profile, 'id' | 'version'>;
  type Saved = Reference & Pick<Profile, 'status'>;
  type Snapshot = {
    base_salary?: Rate | null;
    name?: string | null;
    phone?: string | null;
    remark?: string | null;
    status?: Status;
    user_id?: Id | null;
    commission_rate?: Rate | null;
    agent_id?: Id | null;
    agent_commission_share_rate?: Rate | null;
    agent_profit_share_rate?: Rate | null;
  };
  type Change = {
    id: Id;
    version: Version;
    action: 'CREATE' | 'UPDATE' | 'ENABLE' | 'DISABLE';
    createUser?: string;
    gmtCreate: string;
    beforeData?: Snapshot | null;
    afterData?: Snapshot | null;
  };
}
