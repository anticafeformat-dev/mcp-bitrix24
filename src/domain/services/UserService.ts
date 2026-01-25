import { BitrixGateway, ListUsersInput, UserFields } from "../ports/BitrixGateway.js";
import { User } from "../entities/User.js";

export class UserService {
  private readonly gateway: BitrixGateway;

  public constructor(gateway: BitrixGateway) {
    this.gateway = gateway;
  }

  public getUserFields(): Promise<UserFields> {
    return this.gateway.getUserFields();
  }

  public getCurrentUser(): Promise<User> {
    return this.gateway.getCurrentUser();
  }

  public listUsers(input: ListUsersInput): Promise<User[]> {
    return this.gateway.listUsers(input);
  }
}
