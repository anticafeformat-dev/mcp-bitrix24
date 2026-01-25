import { BitrixGateway, CreateGroupInput, ListGroupsInput } from "../ports/BitrixGateway.js";
import { Group } from "../entities/Group.js";

export class GroupService {
  private readonly gateway: BitrixGateway;

  public constructor(gateway: BitrixGateway) {
    this.gateway = gateway;
  }

  public createGroup(input: CreateGroupInput): Promise<number> {
    return this.gateway.createGroup(input);
  }

  public listGroups(input: ListGroupsInput): Promise<Group[]> {
    return this.gateway.listGroups(input);
  }
}
