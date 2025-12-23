package com.safety.safetysystem.controller;

import java.io.IOException;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.ModelAndView;

import jakarta.servlet.http.HttpServletRequest;

import com.safety.safetysystem.model.Checklist;
import com.safety.safetysystem.model.Employee;
import com.safety.safetysystem.model.Incidents;
import com.safety.safetysystem.repo.ChecklistRepo;
import com.safety.safetysystem.repo.EmployeeRepo;
import com.safety.safetysystem.repo.IncidentRepo;

@Controller
@RequestMapping("/safetyofficer")
public class SafetyOfficerController {

    @Autowired
    EmployeeRepo eoRepo;
    @Autowired 
    IncidentRepo ioRepo;
    
    @RequestMapping("/safetyofficerhome")
    public ModelAndView safetyofficerhome() {
        return new ModelAndView("safetyofficer/safetyofficerhome");
    }

    @RequestMapping("/employeeaddform")
    public ModelAndView employeeaddform() {
        return new ModelAndView("safetyofficer/employeeaddform");
    }

    @RequestMapping("/addemployeedb")
    public String addemployeedb(HttpServletRequest request) {

        Employee obj = new Employee();
        obj.setName(request.getParameter("name"));
        obj.setDateofbirth(request.getParameter("dateofbirth"));
        obj.setGender(request.getParameter("gender"));
        obj.setAddress(request.getParameter("address"));
        obj.setMobileno(request.getParameter("mobileno"));
        obj.setEmergencycontactnum(request.getParameter("emergencycontactnum"));
        obj.setBloodgroup(request.getParameter("bloodgroup"));
        obj.setDesignation(request.getParameter("designation"));

        eoRepo.save(obj);

        return "redirect:/safetyofficer/employeedetails";
    }

    @RequestMapping("/employeedetails")
    public ModelAndView employeedetails(Model m) {

        List<Employee> list = eoRepo.findAll();
        m.addAttribute("employees", list);

        return new ModelAndView("safetyofficer/employeedetails");
    }

 

    @RequestMapping("/addincidentdetails")
    public ModelAndView addincidentdetails() {
        return new ModelAndView("safetyofficer/addincidentdetails");
    }
    
    @PostMapping("/incidentdb")
    public String incidentdb(@RequestParam("images") MultipartFile[] files, HttpServletRequest request) {

        Incidents obj = new Incidents();

        obj.setTime(request.getParameter("time"));
        obj.setDate(request.getParameter("date"));
        obj.setLocation(request.getParameter("location"));
        obj.setDescription(request.getParameter("description"));
        obj.setCategory(request.getParameter("category"));
        obj.setInjury(request.getParameter("injury"));
        obj.setUploadedby(request.getParameter("uploadedby"));  // corrected spelling
        obj.setContactno(request.getParameter("contactno"));
        obj.setWitnessdetails(request.getParameter("witnessdetails"));
        obj.setActiontaken(request.getParameter("actiontaken"));
        obj.setStatus("Pending");
        
    
        // ---------- IMAGE PROCESSING ----------
        try {
            if (files != null && files.length > 0 && !files[0].isEmpty()) {
                // store FIRST image (your DB supports only one)
                obj.setImages(files[0].getBytes());
            }
        } catch (Exception e) {
            e.printStackTrace();
        }

        ioRepo.save(obj);

        return "redirect:/safetyofficer/incidentview";
    }

    
    @PostMapping("/upload")
    public String uploadIncident(@RequestParam("image") MultipartFile file) throws IOException {
        Incidents incident = new Incidents();
        incident.setImages(file.getBytes()); // store bytes
        ioRepo.save(incident);
		return null;
    }
    @RequestMapping("/incidentview")
    public ModelAndView incidentview(Model m) {
    	
    	  List<Incidents> list = ioRepo.findAll();
          m.addAttribute("incident", list);

    	return new ModelAndView("safetyofficer/incidentview");
    }
    
    
    
    @Autowired
    ChecklistRepo clRepo;

 // 🔹 Show Add Checklist Page
    @RequestMapping("/addchecklist")
    public ModelAndView showChecklistForm() {
        return new ModelAndView("safetyofficer/addchecklist");
    }

    // 🔹 Save Data to DB
    @PostMapping("/savechecklist")
    public String saveChecklist(HttpServletRequest request) {

        Checklist obj = new Checklist();

        obj.setLocation(request.getParameter("location"));
        obj.setPressureGauge(request.getParameter("pressureGauge"));
        obj.setPinSeal(request.getParameter("pinSeal"));
        obj.setHoseCondition(request.getParameter("hoseCondition"));
        obj.setMounting(request.getParameter("mounting"));
        obj.setValidity(request.getParameter("validity"));

        clRepo.save(obj);

        return "redirect:/safetyofficer/viewchecklist";
    }

    // 🔹 Show Checklist List Page
    @RequestMapping("/viewchecklist")
    public ModelAndView viewChecklist(Model m) {
        m.addAttribute("checklist", clRepo.findAll());
        return new ModelAndView("safetyofficer/viewchecklist");
    }
}
