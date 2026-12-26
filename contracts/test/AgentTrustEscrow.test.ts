import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-toolbox/network-helpers";
import {
  AgentTrustEscrow,
  MockDisputeTemplateRegistry,
  MockEvidenceModule,
  MockKlerosCore,
  MockUSDC,
} from "../typechain-types";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

const USDC = (n: string) => ethers.parseUnits(n, 6);
const FEE = ethers.parseEther("0.00081");
const CRITERIA = ethers.keccak256(ethers.toUtf8Bytes("Working shoe store with cart and checkout"));
const METADATA = "ipfs://agenttrust/task-metadata";
const DELIVERABLE = "ipfs://agenttrust/deliverable";
const EVIDENCE = "ipfs://agenttrust/evidence";
const COUNTER_EVIDENCE = "ipfs://agenttrust/counter-evidence";
const CLIENT_EVIDENCE = "ipfs://agenttrust/client-follow-up";
const DEFAULT_REVIEW_WINDOW = 3 * 24 * 60 * 60;
const DEFAULT_DELIVERY_WINDOW = 24 * 60 * 60;

enum Status {
  None = 0,
  Funded = 1,
  Submitted = 2,
  Disputed = 3,
  Released = 4,
  Refunded = 5,
}

describe("AgentTrustEscrow", function () {
  async function deployFixture() {
    const [client, agent, stranger] = await ethers.getSigners();

    const usdc = (await (await ethers.getContractFactory("MockUSDC")).deploy()) as unknown as MockUSDC;
    const kleros = (await (
      await ethers.getContractFactory("MockKlerosCore")
    ).deploy(FEE)) as unknown as MockKlerosCore;
    const evidenceModule = (await (
      await ethers.getContractFactory("MockEvidenceModule")
    ).deploy()) as unknown as MockEvidenceModule;
    const disputeTemplateRegistry = (await (
      await ethers.getContractFactory("MockDisputeTemplateRegistry")
    ).deploy()) as unknown as MockDisputeTemplateRegistry;

    const escrow = (await (
      await ethers.getContractFactory("AgentTrustEscrow")
    ).deploy(
      await usdc.getAddress(),
      await kleros.getAddress(),
      await evidenceModule.getAddress(),
      await disputeTemplateRegistry.getAddress()
    )) as unknown as AgentTrustEscrow;

    await usdc.mint(client.address, USDC("1000"));
    await usdc.connect(client).approve(await escrow.getAddress(), USDC("1000"));

    return { escrow, usdc, kleros, evidenceModule, disputeTemplateRegistry, client, agent, stranger };
  }

  async function fundedTask() {
    const ctx = await loadFixture(deployFixture);
    const tx = await ctx.escrow
      .connect(ctx.client)
      .createTask(ctx.agent.address, USDC("25"), CRITERIA, METADATA);
    await tx.wait();
    return { ...ctx, taskId: 1n };
  }

  async function submittedTask() {
    const ctx = await fundedTask();
    await ctx.escrow.connect(ctx.agent).submitWork(ctx.taskId, DELIVERABLE);
    return ctx;
  }

  describe("Kleros template and evidence", function () {
    it("registers the dispute template in the constructor and stores templateId", async function () {
      const { escrow, disputeTemplateRegistry } = await loadFixture(deployFixture);

      const templateId = await escrow.templateId();
      expect(templateId).to.equal(0);
      expect(await disputeTemplateRegistry.templates()).to.equal(1);
      expect(await disputeTemplateRegistry.templateTagOf(templateId)).to.equal("AgentTrust");
      expect(await disputeTemplateRegistry.templateDataMappingsOf(templateId)).to.equal("[]");

      const templateData = await disputeTemplateRegistry.templateDataOf(templateId);
      expect(templateData).to.equal(await escrow.DISPUTE_TEMPLATE());

      const parsed = JSON.parse(templateData) as {
        version: string;
        title: string;
        description: string;
        question: string;
        type: string;
        answers: { id: string; title: string; description: string }[];
      };
      expect(parsed.version).to.equal("1.0");
      expect(parsed.title).to.equal("AgentTrust AI Service Escrow Dispute");
      expect(parsed.question).to.equal(
        "Did the AI agent satisfy the locked acceptance criteria for this AgentTrust task?"
      );
      expect(parsed.type).to.equal("single-select");
      expect(parsed.description).to.match(/acceptance criteria/i);
      expect(parsed.description).to.match(/Testing Agent/i);
      expect(parsed.answers).to.deep.equal([
        {
          id: "0x1",
          title: "Pay Agent",
          description: "Release the escrowed USDC to the AI agent.",
        },
        {
          id: "0x2",
          title: "Refund Client",
          description: "Refund the escrowed USDC to the client.",
        },
      ]);
    });

    it("emits DisputeRequest with the registered templateId", async function () {
      const { escrow, kleros, client, taskId } = await submittedTask();
      const templateId = await escrow.templateId();

      await expect(escrow.connect(client).raiseDispute(taskId, EVIDENCE, { value: FEE }))
        .to.emit(escrow, "DisputeRequest")
        .withArgs(await kleros.getAddress(), 0, taskId, templateId, "");
    });

    it("forwards raiseDispute evidence to EvidenceModule.submitEvidence", async function () {
      const { escrow, evidenceModule, client, taskId } = await submittedTask();

      await expect(escrow.connect(client).raiseDispute(taskId, EVIDENCE, { value: FEE }))
        .to.emit(evidenceModule, "Evidence")
        .withArgs(taskId, await escrow.getAddress(), EVIDENCE);

      expect(await evidenceModule.lastExternalDisputeID()).to.equal(taskId);
      expect(await evidenceModule.lastEvidence()).to.equal(EVIDENCE);
      expect(await evidenceModule.submissionCount()).to.equal(1);
    });

    it("forwards submitEvidence URIs to EvidenceModule.submitEvidence", async function () {
      const { escrow, evidenceModule, client, agent, taskId } = await submittedTask();
      await escrow.connect(client).raiseDispute(taskId, EVIDENCE, { value: FEE });

      await expect(escrow.connect(agent).submitEvidence(taskId, COUNTER_EVIDENCE))
        .to.emit(evidenceModule, "Evidence")
        .withArgs(taskId, await escrow.getAddress(), COUNTER_EVIDENCE)
        .and.to.emit(escrow, "Evidence")
        .withArgs(taskId, agent.address, COUNTER_EVIDENCE)
        .and.to.emit(escrow, "CounterEvidenceSubmitted")
        .withArgs(taskId, 0, agent.address, COUNTER_EVIDENCE);

      expect(await evidenceModule.lastExternalDisputeID()).to.equal(taskId);
      expect(await evidenceModule.lastEvidence()).to.equal(COUNTER_EVIDENCE);
      expect(await evidenceModule.submissionCount()).to.equal(2);
    });

    it("reverts constructor deployment when DisputeTemplateRegistry is the zero address", async function () {
      const { usdc, kleros, evidenceModule } = await loadFixture(deployFixture);
      const factory = await ethers.getContractFactory("AgentTrustEscrow");

      await expect(
        factory.deploy(
          await usdc.getAddress(),
          await kleros.getAddress(),
          await evidenceModule.getAddress(),
          ethers.ZeroAddress
        )
      ).to.be.revertedWithCustomError(factory, "ZeroAddress");
    });
  });

  describe("happy path", function () {
    it("createTask -> submitWork -> approveWork releases USDC to the agent", async function () {
      const { escrow, usdc, client, agent } = await loadFixture(deployFixture);

      await expect(
        escrow.connect(client).createTask(agent.address, USDC("25"), CRITERIA, METADATA)
      )
        .to.emit(escrow, "TaskCreated")
        .withArgs(1, client.address, agent.address, USDC("25"), CRITERIA, METADATA);

      expect(await usdc.balanceOf(await escrow.getAddress())).to.equal(USDC("25"));
      expect(await escrow.getTaskStatus(1)).to.equal(Status.Funded);

      await expect(escrow.connect(agent).submitWork(1, DELIVERABLE))
        .to.emit(escrow, "WorkSubmitted")
        .withArgs(1, agent.address, DELIVERABLE);
      expect(await escrow.getTaskStatus(1)).to.equal(Status.Submitted);

      const agentBefore = await usdc.balanceOf(agent.address);
      await expect(escrow.connect(client).approveWork(1))
        .to.emit(escrow, "WorkApproved")
        .withArgs(1, client.address)
        .and.to.emit(escrow, "PaymentReleased")
        .withArgs(1, agent.address, USDC("25"));

      expect(await usdc.balanceOf(agent.address)).to.equal(agentBefore + USDC("25"));
      expect(await usdc.balanceOf(await escrow.getAddress())).to.equal(0);
      expect(await escrow.getTaskStatus(1)).to.equal(Status.Released);
    });
  });

  describe("dispute paths", function () {
    it("ruling 1 (AgentWins) releases USDC to the agent", async function () {
      const { escrow, usdc, kleros, client, agent, taskId } = await submittedTask();

      await expect(
        escrow.connect(client).raiseDispute(taskId, EVIDENCE, { value: FEE })
      ).to.emit(escrow, "DisputeRaised");

      expect(await escrow.getTaskStatus(taskId)).to.equal(Status.Disputed);
      expect(await usdc.balanceOf(await escrow.getAddress())).to.equal(USDC("25"));

      const agentBefore = await usdc.balanceOf(agent.address);
      await expect(kleros.giveRuling(0, 1))
        .to.emit(escrow, "Ruling")
        .and.to.emit(escrow, "DisputeResolved")
        .withArgs(taskId, 0, 1)
        .and.to.emit(escrow, "PaymentReleased")
        .withArgs(taskId, agent.address, USDC("25"));

      expect(await usdc.balanceOf(agent.address)).to.equal(agentBefore + USDC("25"));
      expect(await usdc.balanceOf(await escrow.getAddress())).to.equal(0);
      expect(await escrow.getTaskStatus(taskId)).to.equal(Status.Released);
    });

    it("ruling 2 (ClientWins) refunds USDC to the client", async function () {
      const { escrow, usdc, kleros, client, taskId } = await submittedTask();

      await escrow.connect(client).raiseDispute(taskId, EVIDENCE, { value: FEE });

      const clientBefore = await usdc.balanceOf(client.address);
      await expect(kleros.giveRuling(0, 2))
        .to.emit(escrow, "DisputeResolved")
        .withArgs(taskId, 0, 2)
        .and.to.emit(escrow, "PaymentRefunded")
        .withArgs(taskId, client.address, USDC("25"));

      expect(await usdc.balanceOf(client.address)).to.equal(clientBefore + USDC("25"));
      expect(await usdc.balanceOf(await escrow.getAddress())).to.equal(0);
      expect(await escrow.getTaskStatus(taskId)).to.equal(Status.Refunded);
    });

    it("ruling 0 (RefuseToArbitrate) refunds USDC to the client", async function () {
      const { escrow, usdc, kleros, agent, client, taskId } = await submittedTask();

      await escrow.connect(agent).raiseDispute(taskId, EVIDENCE, { value: FEE });

      const clientBefore = await usdc.balanceOf(client.address);
      await expect(kleros.giveRuling(0, 0))
        .to.emit(escrow, "DisputeResolved")
        .withArgs(taskId, 0, 0)
        .and.to.emit(escrow, "PaymentRefunded")
        .withArgs(taskId, client.address, USDC("25"));

      expect(await usdc.balanceOf(client.address)).to.equal(clientBefore + USDC("25"));
      expect(await escrow.getTaskStatus(taskId)).to.equal(Status.Refunded);
    });
  });

  describe("security checks", function () {
    it("reverts when an unauthorized caller submits, approves, disputes, or rules", async function () {
      const { escrow, stranger, client, agent, taskId } = await submittedTask();

      await expect(escrow.connect(stranger).submitWork(taskId, DELIVERABLE)).to.be.revertedWithCustomError(
        escrow,
        "NotAgent"
      );
      await expect(escrow.connect(agent).approveWork(taskId)).to.be.revertedWithCustomError(
        escrow,
        "NotClient"
      );
      await expect(escrow.connect(stranger).approveWork(taskId)).to.be.revertedWithCustomError(
        escrow,
        "NotClient"
      );
      await expect(
        escrow.connect(stranger).raiseDispute(taskId, EVIDENCE, { value: FEE })
      ).to.be.revertedWithCustomError(escrow, "NotParty");
      await expect(escrow.connect(stranger).rule(0, 1)).to.be.revertedWithCustomError(
        escrow,
        "NotArbitrator"
      );
      await expect(escrow.connect(client).rule(0, 1)).to.be.revertedWithCustomError(
        escrow,
        "NotArbitrator"
      );
    });

    it("reverts when the arbitration fee is insufficient", async function () {
      const { escrow, client, taskId } = await submittedTask();
      await expect(
        escrow.connect(client).raiseDispute(taskId, EVIDENCE, { value: FEE - 1n })
      ).to.be.revertedWithCustomError(escrow, "InsufficientArbitrationFee");
    });

    it("reverts on double payment, re-dispute, and a second ruling", async function () {
      const { escrow, kleros, client, agent, taskId } = await submittedTask();

      await escrow.connect(client).approveWork(taskId);
      await expect(escrow.connect(client).approveWork(taskId)).to.be.revertedWithCustomError(
        escrow,
        "InvalidStatus"
      );
      await expect(
        escrow.connect(client).raiseDispute(taskId, EVIDENCE, { value: FEE })
      ).to.be.revertedWithCustomError(escrow, "InvalidStatus");

      const second = await submittedAfterNewTask(escrow, client, agent);
      await escrow.connect(client).raiseDispute(second, EVIDENCE, { value: FEE });
      await expect(
        escrow.connect(agent).raiseDispute(second, EVIDENCE, { value: FEE })
      ).to.be.revertedWithCustomError(escrow, "InvalidStatus");
      await expect(escrow.connect(client).approveWork(second)).to.be.revertedWithCustomError(
        escrow,
        "InvalidStatus"
      );

      await kleros.giveRuling(0, 1);
      await expect(kleros.giveRuling(0, 1)).to.be.revertedWith("MockKlerosCore: already ruled");
      await expect(kleros.replayRule(0, 1)).to.be.revertedWithCustomError(
        escrow,
        "DisputeAlreadyRuled"
      );
    });

    it("refunds excess ETH sent with raiseDispute", async function () {
      const { escrow, kleros, client, taskId } = await submittedTask();
      const extra = ethers.parseEther("0.01");
      const sent = FEE + extra;

      const clientBefore = await ethers.provider.getBalance(client.address);
      const tx = await escrow.connect(client).raiseDispute(taskId, EVIDENCE, { value: sent });
      const receipt = await tx.wait();
      const gas = receipt!.gasUsed * receipt!.gasPrice;
      const clientAfter = await ethers.provider.getBalance(client.address);

      expect(clientBefore - clientAfter).to.equal(FEE + gas);
      expect(await ethers.provider.getBalance(await kleros.getAddress())).to.equal(FEE);
      expect(await ethers.provider.getBalance(await escrow.getAddress())).to.equal(0);
    });

    it("reads arbitration cost live from KlerosCore instead of a hardcoded fee", async function () {
      const { escrow, kleros } = await loadFixture(deployFixture);
      expect(await escrow.getArbitrationCost()).to.equal(FEE);

      const updated = ethers.parseEther("0.002");
      await kleros.setArbitrationFee(updated);
      expect(await escrow.getArbitrationCost()).to.equal(updated);
    });

    it("does not allow withdrawing contested funds while a dispute is open", async function () {
      const { escrow, usdc, client, agent, taskId } = await submittedTask();
      await escrow.connect(client).raiseDispute(taskId, EVIDENCE, { value: FEE });

      await expect(escrow.connect(client).approveWork(taskId)).to.be.revertedWithCustomError(
        escrow,
        "InvalidStatus"
      );
      expect(await usdc.balanceOf(await escrow.getAddress())).to.equal(USDC("25"));
      expect(await usdc.balanceOf(agent.address)).to.equal(0);
    });
  });

  describe("submitEvidence", function () {
    async function disputedTask() {
      const ctx = await submittedTask();
      await ctx.escrow.connect(ctx.client).raiseDispute(ctx.taskId, EVIDENCE, { value: FEE });
      return ctx;
    }

    it("lets the agent submit counter-evidence while Disputed", async function () {
      const { escrow, agent, taskId } = await disputedTask();

      await expect(escrow.connect(agent).submitEvidence(taskId, COUNTER_EVIDENCE))
        .to.emit(escrow, "Evidence")
        .withArgs(taskId, agent.address, COUNTER_EVIDENCE)
        .and.to.emit(escrow, "CounterEvidenceSubmitted")
        .withArgs(taskId, 0, agent.address, COUNTER_EVIDENCE);

      expect(await escrow.getTaskStatus(taskId)).to.equal(Status.Disputed);
    });

    it("lets the client submit additional evidence while Disputed", async function () {
      const { escrow, client, taskId } = await disputedTask();

      await expect(escrow.connect(client).submitEvidence(taskId, CLIENT_EVIDENCE))
        .to.emit(escrow, "Evidence")
        .withArgs(taskId, client.address, CLIENT_EVIDENCE)
        .and.to.emit(escrow, "CounterEvidenceSubmitted")
        .withArgs(taskId, 0, client.address, CLIENT_EVIDENCE);
    });

    it("reverts when a non-party submits evidence", async function () {
      const { escrow, stranger, taskId } = await disputedTask();

      await expect(
        escrow.connect(stranger).submitEvidence(taskId, COUNTER_EVIDENCE)
      ).to.be.revertedWithCustomError(escrow, "NotParty");
    });

    it("reverts when the task is not Disputed", async function () {
      const { escrow, client, taskId } = await submittedTask();

      await expect(
        escrow.connect(client).submitEvidence(taskId, COUNTER_EVIDENCE)
      ).to.be.revertedWithCustomError(escrow, "InvalidStatus");
    });

    it("reverts when the evidence URI is empty", async function () {
      const { escrow, agent, taskId } = await disputedTask();

      await expect(escrow.connect(agent).submitEvidence(taskId, "")).to.be.revertedWithCustomError(
        escrow,
        "EmptyUri"
      );
    });
  });

  describe("claimAfterTimeout", function () {
    async function increasePastReviewDeadline() {
      await ethers.provider.send("evm_increaseTime", [DEFAULT_REVIEW_WINDOW + 1]);
      await ethers.provider.send("evm_mine", []);
    }

    it("reverts before reviewDeadline", async function () {
      const { escrow, agent, taskId } = await submittedTask();

      await expect(escrow.connect(agent).claimAfterTimeout(taskId)).to.be.revertedWithCustomError(
        escrow,
        "ReviewWindowNotElapsed"
      );
    });

    it("releases USDC to the agent after evm_increaseTime past reviewDeadline", async function () {
      const { escrow, usdc, agent, taskId } = await submittedTask();
      await increasePastReviewDeadline();

      const agentBefore = await usdc.balanceOf(agent.address);
      await expect(escrow.connect(agent).claimAfterTimeout(taskId))
        .to.emit(escrow, "PaymentReleased")
        .withArgs(taskId, agent.address, USDC("25"))
        .and.to.emit(escrow, "TimeoutClaimed")
        .withArgs(taskId, agent.address, USDC("25"));

      expect(await usdc.balanceOf(agent.address)).to.equal(agentBefore + USDC("25"));
      expect(await usdc.balanceOf(await escrow.getAddress())).to.equal(0);
      expect(await escrow.getTaskStatus(taskId)).to.equal(Status.Released);
    });

    it("reverts if a non-agent calls claimAfterTimeout", async function () {
      const { escrow, client, stranger, taskId } = await submittedTask();
      await increasePastReviewDeadline();

      await expect(escrow.connect(client).claimAfterTimeout(taskId)).to.be.revertedWithCustomError(
        escrow,
        "NotAgent"
      );
      await expect(escrow.connect(stranger).claimAfterTimeout(taskId)).to.be.revertedWithCustomError(
        escrow,
        "NotAgent"
      );
    });

    it("reverts if the task was disputed before the deadline and keeps contested funds locked", async function () {
      const { escrow, usdc, client, agent, taskId } = await submittedTask();
      await escrow.connect(client).raiseDispute(taskId, EVIDENCE, { value: FEE });
      await increasePastReviewDeadline();

      await expect(escrow.connect(agent).claimAfterTimeout(taskId)).to.be.revertedWithCustomError(
        escrow,
        "InvalidStatus"
      );
      expect(await usdc.balanceOf(await escrow.getAddress())).to.equal(USDC("25"));
      expect(await usdc.balanceOf(agent.address)).to.equal(0);
      expect(await escrow.getTaskStatus(taskId)).to.equal(Status.Disputed);
    });

    it("prevents a double claim after timeout", async function () {
      const { escrow, usdc, agent, taskId } = await submittedTask();
      await increasePastReviewDeadline();

      await escrow.connect(agent).claimAfterTimeout(taskId);
      await expect(escrow.connect(agent).claimAfterTimeout(taskId)).to.be.revertedWithCustomError(
        escrow,
        "InvalidStatus"
      );
      expect(await usdc.balanceOf(agent.address)).to.equal(USDC("25"));
      expect(await usdc.balanceOf(await escrow.getAddress())).to.equal(0);
    });
  });

  describe("4 required payout and refund outcomes", function () {
    const AMOUNT = USDC("25");
    const CLIENT_START = USDC("1000");

    async function increasePastDeliveryDeadline() {
      await ethers.provider.send("evm_increaseTime", [DEFAULT_DELIVERY_WINDOW + 1]);
      await ethers.provider.send("evm_mine", []);
    }

    async function expectBalances(
      usdc: MockUSDC,
      escrow: AgentTrustEscrow,
      client: HardhatEthersSigner,
      agent: HardhatEthersSigner,
      clientBal: bigint,
      agentBal: bigint,
      escrowBal: bigint
    ) {
      expect(await usdc.balanceOf(client.address)).to.equal(clientBal);
      expect(await usdc.balanceOf(agent.address)).to.equal(agentBal);
      expect(await usdc.balanceOf(await escrow.getAddress())).to.equal(escrowBal);
    }

    it("1. Delivered and approved: Agent gets paid", async function () {
      const { escrow, usdc, client, agent } = await loadFixture(deployFixture);

      await escrow.connect(client).createTask(agent.address, AMOUNT, CRITERIA, METADATA);
      await expectBalances(usdc, escrow, client, agent, CLIENT_START - AMOUNT, 0n, AMOUNT);
      expect(await escrow.getTaskStatus(1)).to.equal(Status.Funded);

      await escrow.connect(agent).submitWork(1, DELIVERABLE);
      expect(await escrow.getTaskStatus(1)).to.equal(Status.Submitted);

      await expect(escrow.connect(client).approveWork(1))
        .to.emit(escrow, "WorkApproved")
        .withArgs(1, client.address)
        .and.to.emit(escrow, "PaymentReleased")
        .withArgs(1, agent.address, AMOUNT);

      await expectBalances(usdc, escrow, client, agent, CLIENT_START - AMOUNT, AMOUNT, 0n);
      expect(await escrow.getTaskStatus(1)).to.equal(Status.Released);
    });

    it("2. Disputed; client wins: Client gets a refund", async function () {
      const { escrow, usdc, kleros, client, agent } = await loadFixture(deployFixture);

      await escrow.connect(client).createTask(agent.address, AMOUNT, CRITERIA, METADATA);
      await escrow.connect(agent).submitWork(1, DELIVERABLE);
      await escrow.connect(client).raiseDispute(1, EVIDENCE, { value: FEE });
      expect(await escrow.getTaskStatus(1)).to.equal(Status.Disputed);
      await expectBalances(usdc, escrow, client, agent, CLIENT_START - AMOUNT, 0n, AMOUNT);

      await expect(kleros.giveRuling(0, 2))
        .to.emit(escrow, "DisputeResolved")
        .withArgs(1, 0, 2)
        .and.to.emit(escrow, "PaymentRefunded")
        .withArgs(1, client.address, AMOUNT);

      await expectBalances(usdc, escrow, client, agent, CLIENT_START, 0n, 0n);
      expect(await escrow.getTaskStatus(1)).to.equal(Status.Refunded);
    });

    it("3. Disputed; agent wins: Agent gets paid", async function () {
      const { escrow, usdc, kleros, client, agent } = await loadFixture(deployFixture);

      await escrow.connect(client).createTask(agent.address, AMOUNT, CRITERIA, METADATA);
      await escrow.connect(agent).submitWork(1, DELIVERABLE);
      await escrow.connect(client).raiseDispute(1, EVIDENCE, { value: FEE });
      expect(await escrow.getTaskStatus(1)).to.equal(Status.Disputed);
      await expectBalances(usdc, escrow, client, agent, CLIENT_START - AMOUNT, 0n, AMOUNT);

      await expect(kleros.giveRuling(0, 1))
        .to.emit(escrow, "DisputeResolved")
        .withArgs(1, 0, 1)
        .and.to.emit(escrow, "PaymentReleased")
        .withArgs(1, agent.address, AMOUNT);

      await expectBalances(usdc, escrow, client, agent, CLIENT_START - AMOUNT, AMOUNT, 0n);
      expect(await escrow.getTaskStatus(1)).to.equal(Status.Released);
    });

    it("4. Not delivered or failed: Client gets a refund via refundFailedTask", async function () {
      const { escrow, usdc, client, agent } = await loadFixture(deployFixture);

      await escrow.connect(client).createTask(agent.address, AMOUNT, CRITERIA, METADATA);
      const task = await escrow.getTask(1);
      expect(task.deliveryDeadline).to.be.gt(0);
      expect(await escrow.DEFAULT_DELIVERY_WINDOW()).to.equal(DEFAULT_DELIVERY_WINDOW);
      await expectBalances(usdc, escrow, client, agent, CLIENT_START - AMOUNT, 0n, AMOUNT);

      await expect(escrow.connect(agent).refundFailedTask(1))
        .to.emit(escrow, "PaymentRefunded")
        .withArgs(1, client.address, AMOUNT)
        .and.to.emit(escrow, "TaskFailedRefunded")
        .withArgs(1, client.address, AMOUNT);

      await expectBalances(usdc, escrow, client, agent, CLIENT_START, 0n, 0n);
      expect(await escrow.getTaskStatus(1)).to.equal(Status.Refunded);
    });

    it("4. Not delivered or failed: Client gets a refund via refundIfUndelivered after deliveryDeadline", async function () {
      const { escrow, usdc, client, agent } = await loadFixture(deployFixture);

      await escrow.connect(client).createTask(agent.address, AMOUNT, CRITERIA, METADATA);
      await expectBalances(usdc, escrow, client, agent, CLIENT_START - AMOUNT, 0n, AMOUNT);

      await increasePastDeliveryDeadline();

      await expect(escrow.connect(client).refundIfUndelivered(1))
        .to.emit(escrow, "PaymentRefunded")
        .withArgs(1, client.address, AMOUNT)
        .and.to.emit(escrow, "UndeliveredRefunded")
        .withArgs(1, client.address, AMOUNT);

      await expectBalances(usdc, escrow, client, agent, CLIENT_START, 0n, 0n);
      expect(await escrow.getTaskStatus(1)).to.equal(Status.Refunded);
    });

    it("4. refundIfUndelivered reverts before deliveryDeadline", async function () {
      const { escrow, usdc, client, agent } = await loadFixture(deployFixture);
      await escrow.connect(client).createTask(agent.address, AMOUNT, CRITERIA, METADATA);

      await expect(escrow.connect(client).refundIfUndelivered(1)).to.be.revertedWithCustomError(
        escrow,
        "DeliveryWindowNotElapsed"
      );
      await expectBalances(usdc, escrow, client, agent, CLIENT_START - AMOUNT, 0n, AMOUNT);
      expect(await escrow.getTaskStatus(1)).to.equal(Status.Funded);
    });

    it("4. refund paths revert for unauthorized callers", async function () {
      const { escrow, usdc, client, agent, stranger } = await loadFixture(deployFixture);
      await escrow.connect(client).createTask(agent.address, AMOUNT, CRITERIA, METADATA);

      await expect(escrow.connect(client).refundFailedTask(1)).to.be.revertedWithCustomError(
        escrow,
        "NotAgent"
      );
      await expect(escrow.connect(stranger).refundFailedTask(1)).to.be.revertedWithCustomError(
        escrow,
        "NotAgent"
      );
      await expect(escrow.connect(agent).refundIfUndelivered(1)).to.be.revertedWithCustomError(
        escrow,
        "NotClient"
      );
      await expect(escrow.connect(stranger).refundIfUndelivered(1)).to.be.revertedWithCustomError(
        escrow,
        "NotClient"
      );

      await increasePastDeliveryDeadline();
      await expect(escrow.connect(agent).refundIfUndelivered(1)).to.be.revertedWithCustomError(
        escrow,
        "NotClient"
      );
      await expect(escrow.connect(stranger).refundIfUndelivered(1)).to.be.revertedWithCustomError(
        escrow,
        "NotClient"
      );

      await expectBalances(usdc, escrow, client, agent, CLIENT_START - AMOUNT, 0n, AMOUNT);
      expect(await escrow.getTaskStatus(1)).to.equal(Status.Funded);
    });

    it("4. refund paths revert once submitWork was called", async function () {
      const { escrow, usdc, client, agent } = await loadFixture(deployFixture);
      await escrow.connect(client).createTask(agent.address, AMOUNT, CRITERIA, METADATA);
      await escrow.connect(agent).submitWork(1, DELIVERABLE);

      await expect(escrow.connect(agent).refundFailedTask(1)).to.be.revertedWithCustomError(
        escrow,
        "InvalidStatus"
      );
      await expect(escrow.connect(client).refundIfUndelivered(1)).to.be.revertedWithCustomError(
        escrow,
        "InvalidStatus"
      );

      await increasePastDeliveryDeadline();
      await expect(escrow.connect(agent).refundFailedTask(1)).to.be.revertedWithCustomError(
        escrow,
        "InvalidStatus"
      );
      await expect(escrow.connect(client).refundIfUndelivered(1)).to.be.revertedWithCustomError(
        escrow,
        "InvalidStatus"
      );

      await expectBalances(usdc, escrow, client, agent, CLIENT_START - AMOUNT, 0n, AMOUNT);
      expect(await escrow.getTaskStatus(1)).to.equal(Status.Submitted);
    });

    it("4. prevents a double refund after refundFailedTask or refundIfUndelivered", async function () {
      const { escrow, usdc, client, agent } = await loadFixture(deployFixture);
      await escrow.connect(client).createTask(agent.address, AMOUNT, CRITERIA, METADATA);

      await escrow.connect(agent).refundFailedTask(1);
      await expect(escrow.connect(agent).refundFailedTask(1)).to.be.revertedWithCustomError(
        escrow,
        "InvalidStatus"
      );
      await increasePastDeliveryDeadline();
      await expect(escrow.connect(client).refundIfUndelivered(1)).to.be.revertedWithCustomError(
        escrow,
        "InvalidStatus"
      );
      await expectBalances(usdc, escrow, client, agent, CLIENT_START, 0n, 0n);
      expect(await escrow.getTaskStatus(1)).to.equal(Status.Refunded);

      await escrow.connect(client).createTask(agent.address, AMOUNT, CRITERIA, METADATA);
      await increasePastDeliveryDeadline();
      await escrow.connect(client).refundIfUndelivered(2);
      await expect(escrow.connect(client).refundIfUndelivered(2)).to.be.revertedWithCustomError(
        escrow,
        "InvalidStatus"
      );
      await expect(escrow.connect(agent).refundFailedTask(2)).to.be.revertedWithCustomError(
        escrow,
        "InvalidStatus"
      );
      await expectBalances(usdc, escrow, client, agent, CLIENT_START, 0n, 0n);
      expect(await escrow.getTaskStatus(2)).to.equal(Status.Refunded);
    });
  });
});

async function submittedAfterNewTask(
  escrow: AgentTrustEscrow,
  client: HardhatEthersSigner,
  agent: HardhatEthersSigner
) {
  await escrow.connect(client).createTask(agent.address, USDC("10"), CRITERIA, METADATA);
  const taskId = 2n;
  await escrow.connect(agent).submitWork(taskId, DELIVERABLE);
  return taskId;
}
