import { PanelType } from './types';

function parsePushInRivetGeneratedName(generatedName: string): any | null {
  if (!generatedName.startsWith('PZMD-')) return null;
  const formState: any = {};
  formState.holeDiameter = generatedName.substring(5);
  return formState;
}

function parseCableEndCoverGeneratedName(generatedName: string): any | null {
  if (!generatedName.startsWith('CEC-')) return null;
  const formState: any = {};
  const parts = generatedName.substring(4).split('-');
  if (parts.length !== 3) return null;
  formState.cableType = parts[0];
  const specPart = parts[1];
  const versionPart = parts[2];
  const cableCountMatch = specPart.match(/^(\d+)\*(\d+)mm²$/);
  if (!cableCountMatch) return null;
  formState.cableCount = cableCountMatch[1];
  formState.cableArea = cableCountMatch[2];
  const colorCode = versionPart.slice(0, -1);
  formState.version = versionPart.slice(-1);
  const knownColors = ['B', 'G', 'O'];
  if (knownColors.includes(colorCode)) {
    formState.color = colorCode;
    formState.customColor = '';
  } else {
    formState.color = 'C';
    formState.customColor = colorCode;
  }
  return formState;
}

function parseWireHarnessClipGeneratedName(generatedName: string): any | null {
  if (!generatedName.startsWith('WHC-')) return null;
  const formState: any = {};
  const parts = generatedName.substring(4).split('-');
  if (parts.length !== 2) return null;
  const specPart = parts[0];
  const versionPart = parts[1];
  const cableCountMatch = specPart.match(/^(\d+)\*\((\d+)\*(\d+)mm²\)$/);
  if (!cableCountMatch) return null;
  formState.cableCount = cableCountMatch[1];
  formState.wireCount = cableCountMatch[2];
  formState.wireArea = cableCountMatch[3];
  const colorCode = versionPart.slice(0, -1);
  formState.version = versionPart.slice(-1);
  const knownColors = ['B', 'G', 'O'];
  if (knownColors.includes(colorCode)) {
    formState.color = colorCode;
    formState.customColor = '';
  } else {
    formState.color = 'C';
    formState.customColor = colorCode;
  }
  return formState;
}

function parseTerminalResistorGeneratedName(generatedName: string): any | null {
  if (!generatedName.startsWith('ER-')) return null;
  const formState: any = {};
  const content = generatedName.substring(3);
  formState.connectorType = content[0];
  const mSpecIndex = content.indexOf('_');
  if (mSpecIndex !== -1) {
    formState.mSpec = content.substring(mSpecIndex + 1);
    const resistanceEndIndex = content.indexOf('Ω');
    formState.resistance = content.substring(1, resistanceEndIndex);
  } else {
    formState.mSpec = 'M8'; // Default
    const resistanceEndIndex = content.indexOf('Ω');
    formState.resistance = content.substring(1, resistanceEndIndex);
  }
  return formState;
}

function parseRepeaterGeneratedName(generatedName: string): any | null {
  const parts = generatedName.split('-');
  if (parts.length !== 3) return null;
  const [generalPart, inletPart, outletPart] = parts;
  if (!generalPart.startsWith('R') || !inletPart.startsWith('I') || !outletPart.startsWith('O')) {
    return null;
  }
  const formState: any = {};
  formState.usageScenario = generalPart[1];
  formState.transferType = generalPart[2];
  formState.inletWiring = inletPart[1];
  formState.inletFunction = inletPart[2];
  formState.outletWiring = outletPart[1];
  formState.outletFunction = outletPart[2];
  const showCurrentRating = formState.outletFunction === 'P' || formState.outletFunction === 'B';
  if (showCurrentRating) {
    if (outletPart.length > 3) {
      formState.currentRating = outletPart.substring(3);
    } else {
      return null; // Invalid name
    }
  } else {
    if (outletPart.length !== 3) {
      return null; // Invalid name
    }
    formState.currentRating = '10A'; // Default
  }
  return formState;
}

function parsePowerBoxGeneratedName(generatedName: string): any | null {
  if (!generatedName.startsWith('P')) return null;
  const parts = generatedName.split('-');
  if (parts.length !== 3) return null;
  const [prefixPart, inputPart, outputPart] = parts;
  if (inputPart.length !== 3 || outputPart.length !== 6) return null;
  const formState: any = {};
  const cellPart = prefixPart.substring(1);
  if (cellPart.length === 0) {
    formState.cellEnabled = '0';
    formState.cellBrand = 'HW'; // Default
    formState.customCellBrandCode = '';
  } else {
    formState.cellEnabled = '1';
    if (cellPart.length === 2) {
      const knownBrands = ['HW', 'RN', 'GP'];
      if (knownBrands.includes(cellPart)) {
        formState.cellBrand = cellPart;
        formState.customCellBrandCode = '';
      } else {
        formState.cellBrand = 'C';
        formState.customCellBrandCode = cellPart;
      }
    } else {
      return null; // Invalid cellPart
    }
  }
  formState.inputVoltage = inputPart[0];
  formState.logicPower = inputPart[1];
  formState.inputConnector = inputPart[2];
  formState.outputVoltage = outputPart.substring(0, 2);
  formState.outputCurrent = outputPart.substring(2, 4);
  formState.outputChannel = outputPart[4];
  formState.outputConnector = outputPart[5];
  return formState;
}

function parseIoModuleGeneratedName(generatedName: string): any | null {
  const parts = generatedName.split('-');
  if (parts.length !== 3) return null;
  const [interfaces, diConfig, doConfig] = parts;
  if (interfaces.length !== 3 || !diConfig.startsWith('I') || !doConfig.startsWith('O')) {
    return null;
  }
  const formState: any = {};
  formState.commInterface = interfaces[0];
  formState.powerInterface = interfaces[1];
  formState.material = interfaces[2];
  if (diConfig === 'I0NA') {
    formState.diCount = '0';
  } else {
    formState.diCount = diConfig[1];
    formState.diType = diConfig[2];
    formState.diPower = diConfig[3];
  }
  if (doConfig === 'O0NA') {
    formState.doCount = '0';
  } else {
    formState.doCount = doConfig[1];
    formState.doType = doConfig[2];
    formState.doPower = doConfig[3];
  }
  return formState;
}

function parseDriverCardGeneratedName(generatedName: string): any | null {
  const parts = generatedName.split('-');
  if (parts.length !== 3) return null;
  const [part1, part2, part3] = parts;
  if (part2.length !== 7) return null;
  const formState: any = {};
  formState.cardType = part1[0];
  formState.driveType = part1[1];
  formState.power = part1.substring(2);
  formState.powerInterface = part2[0];
  formState.photoInterface = part2[1];
  const driveObjectCode = part2[2];
  formState.controlType = part2[3];
  formState.driveCount = part2[4];
  formState.protectionLevel = part2[5];
  formState.logoInclude = part2[6];
  if (formState.cardType === 'B') {
    formState.driveObject = driveObjectCode;
    formState.motorBrand = part3.substring(0, 1);
    formState.finalOption = part3.substring(1);
  } else {
    formState.driveObject = 'I'; // Default for cardType 'P'
    formState.motorBrand = part3.substring(0, 2);
    formState.finalOption = part3.substring(2);
  }
  return formState;
}

function parseElectricRollerGeneratedName(generatedName: string): any | null {
  const parts = generatedName.split('-');
  if (parts.length !== 5 || (parts[0] !== 'IDR' && parts[0] !== 'EDR')) {
    return null;
  }
  const [rollerType, diameter, transmissionPart, installationSize, electricalPart] = parts;
  const formState: any = {
    rollerType,
    diameter,
    installationSize,
  };
  formState.transmissionType = transmissionPart[0];
  formState.material = transmissionPart[1];
  formState.installation = transmissionPart[2];
  formState.gearRatio = transmissionPart.slice(3);
  formState.voltage = electricalPart.slice(0, 2);
  formState.connection = electricalPart.slice(2, 3);
  formState.antiStatic = electricalPart.endsWith('F');
  return formState;
}

function parseGatewayGeneratedName(generatedName: string): any | null {
  const parts = generatedName.split('-');
  if (parts.length !== 3) return null;
  const [protocol, hardwareConfig, canProtocol] = parts;
  const validProtocols = ['EC', 'PN', 'EIP'];
  if (!validProtocols.includes(protocol)) {
    return null;
  }
  const formState: any = {};
  formState.protocol = protocol;
  formState.canProtocol = canProtocol;
  let chip = '';
  let networkInterface = '';
  let interfacePart = '';
  if (protocol === 'PN') {
    if (hardwareConfig.length < 2) return null;
    chip = hardwareConfig[0];
    networkInterface = hardwareConfig[1];
    interfacePart = hardwareConfig.substring(2);
    formState.chip = chip;
  } else {
    if (hardwareConfig.length < 1) return null;
    networkInterface = hardwareConfig[0];
    interfacePart = hardwareConfig.substring(1);
    formState.chip = 'T'; // Default
  }
  formState.networkInterface = networkInterface;
  if (interfacePart.length === 1) {
    formState.sameInterfaceCheck = true;
    formState.sharedConnector = interfacePart;
    formState.powerConnector = '';
    formState.canConnector = '';
  } else if (interfacePart.length === 2) {
    formState.sameInterfaceCheck = false;
    formState.sharedConnector = '';
    formState.powerConnector = interfacePart[0];
    formState.canConnector = interfacePart[1];
  } else {
    return null; // Invalid interfacePart
  }
  return formState;
}

export const parseGeneratedName = (generatedName: string): { panelType: PanelType; formState: any } | null => {
  const pushInRivetResult = parsePushInRivetGeneratedName(generatedName);
  if (pushInRivetResult) {
    return { panelType: PanelType.PushInRivet, formState: pushInRivetResult };
  }

  const cableEndCoverResult = parseCableEndCoverGeneratedName(generatedName);
  if (cableEndCoverResult) {
    return { panelType: PanelType.CableEndCover, formState: cableEndCoverResult };
  }

  const wireHarnessClipResult = parseWireHarnessClipGeneratedName(generatedName);
  if (wireHarnessClipResult) {
    return { panelType: PanelType.WireHarnessClip, formState: wireHarnessClipResult };
  }

  const terminalResistorResult = parseTerminalResistorGeneratedName(generatedName);
  if (terminalResistorResult) {
    return { panelType: PanelType.TerminalResistor, formState: terminalResistorResult };
  }

  const repeaterResult = parseRepeaterGeneratedName(generatedName);
  if (repeaterResult) {
    return { panelType: PanelType.Repeater, formState: repeaterResult };
  }

  const powerBoxResult = parsePowerBoxGeneratedName(generatedName);
  if (powerBoxResult) {
    return { panelType: PanelType.PowerBox, formState: powerBoxResult };
  }

  const ioModuleResult = parseIoModuleGeneratedName(generatedName);
  if (ioModuleResult) {
    return { panelType: PanelType.IoModule, formState: ioModuleResult };
  }

  const driverCardResult = parseDriverCardGeneratedName(generatedName);
  if (driverCardResult) {
    return { panelType: PanelType.DriverCard, formState: driverCardResult };
  }

  const gatewayResult = parseGatewayGeneratedName(generatedName);
  if (gatewayResult) {
    return { panelType: PanelType.Gateway, formState: gatewayResult };
  }

  const electricRollerResult = parseElectricRollerGeneratedName(generatedName);
  if (electricRollerResult) {
    return { panelType: PanelType.ElectricRoller, formState: electricRollerResult };
  }

  return null;
};